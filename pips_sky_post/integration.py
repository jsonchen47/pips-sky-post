"""Anki/Qt adapter. Card scheduling and card templates remain owned by Anki."""
from __future__ import annotations

import hashlib
import json
import logging
from pathlib import Path
import time

from aqt import gui_hooks, mw
from aqt.qt import QAction, QApplication, QDockWidget, QEvent, QObject, QTimer, Qt, QWidget
from aqt.sound import av_player
from aqt.theme import theme_manager
from aqt.utils import tooltip, openLink
from aqt.webview import AnkiWebView

from .compat import TimerOwnership, card_audio_active
from .core import COSMETICS, MODES, Ledger, settings_from
from .countdown import Countdown
from .storage import profile_save
from .content import PACK, equipment
from .support import creator_links
from .scheduling import classify_card

LOG = logging.getLogger(__name__)
ROOT = Path(__file__).parent
controller = None


class WindowEvents(QObject):
    def __init__(self, owner):
        super().__init__(mw)
        self.owner = owner

    def eventFilter(self, obj, event):
        if obj is mw and event.type() == QEvent.Type.Resize:
            self.owner.place_dock()
        return False


class SkyPost:
    def __init__(self) -> None:
        self.ledger = Ledger()
        self.path = None
        self.dock = None
        self.web = None
        self.active = False
        self.paused = False
        self.typing = False
        self.ready = False
        self.audio = False
        self.side = 'idle'
        self.view = 'flight'
        self.category = 'new'
        self.pending = None
        self.snapshot = None
        self.session_start = 0
        self.countdown = Countdown()
        self.ownership = None
        self.last_poll = 0.0
        self.poll_pending = False
        self.error_reported = False
        self.effect_serial = 0
        self.effect = None
        self.events = WindowEvents(self)
        mw.installEventFilter(self.events)
        self.timer = QTimer(mw)
        self.timer.setInterval(100)
        self.timer.timeout.connect(self.tick)
        self.timer.start()
        self.menu = mw.form.menuTools.addMenu("Pip's Sky Post")
        self.enable_action = QAction('Enable Sky Post', mw)
        self.enable_action.setCheckable(True)
        self.enable_action.setChecked(True)
        self.enable_action.triggered.connect(self.enable)
        self.menu.addAction(self.enable_action)
        for label, view in [('Route & letters', 'route'), ('Wardrobe', 'wardrobe'), ('Settings', 'settings')]:
            action = QAction(label, mw)
            action.triggered.connect(lambda checked=False, v=view: self.open_view(v))
            self.menu.addAction(action)

    def fail(self, message: str, error: Exception) -> None:
        LOG.exception(message, exc_info=error)
        if not self.error_reported:
            self.error_reported = True
            tooltip(f"Sky Post: {message}. Your Anki reviews are unaffected.", period=7000)

    def profile_open(self) -> None:
        folder = str(Path(mw.pm.profileFolder()).resolve())
        key = hashlib.sha256(folder.encode()).hexdigest()[:24]
        self.path = ROOT / 'user_files' / 'profiles' / f'{key}.json'
        self.error_reported = False
        try:
            self.path=profile_save(ROOT,key)
            self.ledger = Ledger.load(self.path, resolve_ids=self.existing_ids)
            self.reconcile()
            self.ledger.compact()
            self.save()
        except Exception as error:
            self.path = None  # never overwrite a save we could not safely load
            self.fail('Could not open the local game save', error)
            self.ledger = Ledger()
        self.session_start = self.ledger.state.reviews
        self.paused = self.typing = self.ready = False
        self.snapshot = self.pending = None
        self.effect = None
        self.side = 'idle'
        self.view = 'flight'
        self.enable_action.setChecked(self.ledger.settings.get('enabled', True))
        if self.ledger.load_warning:
            tooltip('Sky Post: ' + self.ledger.load_warning, period=12000)

    def save(self) -> None:
        if self.path is not None:
            try:
                self.ledger.save(self.path)
            except OSError as error:
                self.fail('Could not save game progress', error)

    def ensure_dock(self) -> None:
        if self.dock is not None:
            return
        self.dock = QDockWidget("Pip's Sky Post", mw)
        self.dock.setObjectName('pips-sky-post')
        self.dock.setAllowedAreas(Qt.DockWidgetArea.RightDockWidgetArea | Qt.DockWidgetArea.BottomDockWidgetArea)
        self.dock.setFeatures(QDockWidget.DockWidgetFeature.NoDockWidgetFeatures)
        title = QWidget(self.dock)
        title.setMinimumSize(1, 0)
        title.setFixedHeight(0)
        self.dock.setTitleBarWidget(title)
        self.web = AnkiWebView(self.dock)
        self.web.setMinimumSize(1, 120)
        self.web.setPlaybackRequiresGesture(False)
        self.web.set_bridge_command(self.bridge, self)
        self.dock.setWidget(self.web)
        mw.addDockWidget(Qt.DockWidgetArea.RightDockWidgetArea, self.dock)
        addon = mw.addonManager.addonFromModule(__name__)
        base = f'/_addons/{addon}/web/'
        html = (ROOT / 'web' / 'index.html').read_text()
        body = html.split('<body>', 1)[1].split('</body>', 1)[0]
        # stdHtml adds its own scripts. The standalone page uses the same files.
        import re
        body = re.sub(r'<script[^>]*src="[^"]+"[^>]*></script>', '', body)
        self.web.stdHtml(body, css=[base + 'style.css'], js=[base + 'content.js', base + 'art.js',
                         base + 'rules.js', base + 'world.js', base + 'motion.js', base + 'combat.js',
                         base + 'flight.js', base + 'audio.js', base + 'game.js'],
                         head='<meta name="viewport" content="width=device-width,initial-scale=1">', context=self,
                         default_css=False)
        self.place_dock()

    def place_dock(self) -> None:
        if self.dock is None:
            return
        narrow = mw.width() < 1080
        area = Qt.DockWidgetArea.BottomDockWidgetArea if narrow else Qt.DockWidgetArea.RightDockWidgetArea
        if mw.dockWidgetArea(self.dock) != area:
            mw.addDockWidget(area, self.dock)
        self.dock.setMinimumSize(0 if narrow else 350, 260 if narrow else 0)
        if not narrow:
            mw.resizeDocks([self.dock], [420], Qt.Orientation.Horizontal)
        else:
            mw.resizeDocks([self.dock], [300], Qt.Orientation.Vertical)

    def enter(self) -> None:
        if self.active or not self.enable_action.isChecked() or not mw.col:
            return
        self.active = True
        self.view = 'flight'
        self.ensure_dock()
        self.dock.show()
        self.ownership = TimerOwnership(mw.reviewer)
        self.ownership.acquire()

    def leave(self) -> None:
        self.active = False
        self.countdown.stop()
        self.pending = self.snapshot = None
        self.side = 'idle'
        if self.ownership:
            self.ownership.release()
            self.ownership = None
        if self.web:
            self.web.eval('window.SkyAudio && window.SkyAudio.stop()')
        if self.dock:
            self.dock.hide()
        self.save()

    def profile_close(self) -> None:
        self.reconcile()
        self.leave()
        self.path = None
        self.ledger = Ledger()
        if self.dock:
            mw.removeDockWidget(self.dock)
            self.web.cleanup()
            self.dock.deleteLater()
            self.dock = self.web = None

    def state_change(self, new, old) -> None:
        if new == 'review':
            self.enter()
        else:
            self.leave()
            if new=='overview' and self.enable_action.isChecked() and mw.col:
                self.ensure_dock()
                self.view='flight'
                self.dock.show()
                self.publish()

    def enable(self, checked) -> None:
        self.ledger.settings['enabled'] = bool(checked)
        self.save()
        if checked and mw.state == 'review':
            self.enter()
            if mw.reviewer.card:
                self.question(mw.reviewer.card)
                if mw.reviewer.state == 'answer':
                    self.answer(mw.reviewer.card)
        elif checked and mw.state=='overview':
            self.ensure_dock()
            self.dock.show()
            self.publish()
        elif not checked:
            self.leave()

    def question(self, card) -> None:
        if not self.enable_action.isChecked():
            return
        self.enter()
        if not self.active:
            return
        same_question = self.snapshot and self.snapshot['cid'] == card.id and self.side == 'question'
        self.side = 'question'
        self.category, overdue_days = classify_card(card, mw.col.sched.today)
        self.snapshot = {'cid': card.id, 'card_kind': self.category, 'overdue_days': overdue_days}
        self.pending = None
        self.typing = self.ready = False
        self.poll_pending = False
        self.audio = card_audio_active(av_player)
        if not same_question:
            self.countdown.start(self.ledger.settings['seconds'], time.monotonic())
        if self.ownership:
            self.ownership.enforce()
            self.ownership.clear_legacy()
        self.publish()
        self.poll_card()

    def answer(self, card) -> None:
        if not self.active:
            return
        self.side = 'answer'
        self.countdown.stop()
        if self.snapshot:
            self.snapshot['timed'] = self.ledger.settings['timer']
        self.typing = False
        if self.ownership:
            self.ownership.enforce()
            self.ownership.clear_legacy()
        self.publish()

    def will_answer(self, handled, reviewer, card):
        if self.active and handled[0] and self.snapshot and self.snapshot['cid'] == card.id:
            before = mw.col.db.scalar('select max(id) from revlog where cid = ?', card.id) or 0
            self.pending = dict(self.snapshot, before=before, mode=self.ledger.settings['mode'], glide_seconds=round(self.countdown.elapsed, 3), timed=self.snapshot.get('timed', self.ledger.settings['timer']))
        return handled

    def did_answer(self, reviewer, card, ease) -> None:
        if not self.active or not self.pending or self.pending['cid'] != card.id:
            return
        pending, self.pending = self.pending, None
        try:
            revlog_id = mw.col.db.scalar('select max(id) from revlog where cid = ?', card.id) or 0
            if revlog_id <= pending['before']:
                return
            effect = self.ledger.commit(revlog_id, card.id, ease, pending['card_kind'], pending['mode'], pending['glide_seconds'], pending['overdue_days'], timed=pending['timed'])
            if effect is None:
                return
            self.snapshot = None
            self.countdown.progress = 0.0
            self.countdown.elapsed = 0.0
            self.effect_serial += 1
            self.effect = dict(effect, serial=self.effect_serial)
            self.save()
            self.publish()
        except Exception as error:
            self.fail('Could not record this game reward', error)

    def existing_ids(self, ids):
        if not mw.col:
            return []
        present = []
        for start in range(0, len(ids), 400):
            chunk = ids[start:start + 400]
            present.extend(mw.col.db.list('select id from revlog where id in (' + ','.join('?' for _ in chunk) + ')', *chunk))
        return present

    def reconcile(self, *args) -> None:
        if not mw.col or not self.ledger.events:
            return
        try:
            present = self.existing_ids(self.ledger.review_ids)
            if self.ledger.reconcile(present):
                self.effect_serial += 1
                self.effect = {'serial': self.effect_serial, 'pose': 'glide', 'kind': 'neutral',
                               'message': 'Flight updated to match your review history'}
                self.save()
                self.publish()
        except Exception as error:
            self.fail('Could not reconcile game progress', error)

    def poll_card(self) -> None:
        if not self.active or self.poll_pending or not mw.reviewer.card:
            return
        self.last_poll = time.monotonic()
        token = self.countdown.token
        self.poll_pending = True
        script = """(() => {const a=document.activeElement; return {
            ready: !!document.getElementById('qa') && typeof _showAnswer === 'function',
            typing: !!a && (['INPUT','TEXTAREA'].includes(a.tagName) || a.isContentEditable)
        };})()"""
        def received(value):
            if token != self.countdown.token:
                return
            self.poll_pending = False
            if self.active and isinstance(value, dict):
                self.ready = bool(value.get('ready'))
                self.typing = bool(value.get('typing'))
        mw.reviewer.web.evalWithCallback(script, received)

    def blocked_reason(self) -> str:
        if self.paused:
            return 'Flight paused'
        if self.view != 'flight':
            return 'Browsing the sky-post'
        if QApplication.activeModalWidget() is not None or QApplication.activeWindow() is not mw:
            return 'Waiting for you'
        if not self.ready:
            return 'Getting the card ready'
        if self.typing:
            return 'Take your time typing'
        if self.audio or card_audio_active(av_player):
            return 'Listening to the card'
        if getattr(self.ledger.state, self.ledger.settings['mode']).phase not in ('flying','ready','grounded'):
            return 'Enjoy the celebration'
        return ''

    def tick(self) -> None:
        if not self.active:
            return
        try:
            if self.ownership:
                self.ownership.enforce()
            now = time.monotonic()
            if now - self.last_poll > .3 and self.side == 'question':
                self.poll_card()
            blocked = self.blocked_reason()
            expired = self.countdown.tick(now, paused=bool(blocked) or not self.ledger.settings['timer'])
            if expired and self.active and mw.state == 'review' and mw.reviewer.state == 'question':
                # Clear running before invoking native reveal: never auto-rate.
                self.side = 'answer'
                mw.reviewer._showAnswer()
            self.publish(blocked=blocked)
        except Exception as error:
            self.countdown.stop()
            self.fail('The flight timer was stopped', error)

    def publish(self, blocked=None) -> None:
        if self.web is None:
            return
        payload = self.ledger.payload()
        payload['creator_links'] = creator_links(PACK.get('creator_links', []))
        payload['card_audio'] = self.audio or card_audio_active(av_player)
        payload['audio_hold'] = self.typing or QApplication.activeModalWidget() is not None or QApplication.activeWindow() is not mw
        payload['theme'] = 'dark' if theme_manager.night_mode else 'light'
        payload['overdue_days'] = self.snapshot.get('overdue_days', 0) if self.snapshot else 0
        payload.update(overview=mw.state=='overview', active=self.active, side=self.side, card_kind=self.category, paused=self.paused,
                       view=self.view, remaining=round(self.countdown.remaining, 2),
                       turn_timed=self.snapshot.get('timed', self.ledger.settings['timer']) if self.snapshot else self.ledger.settings['timer'],
                       glide_seconds=round(self.countdown.elapsed, 3), timer_total=self.countdown.total, timed_out=self.countdown.fired, descent_progress=self.countdown.progress,
                       card_token=self.countdown.token,
                       blocked=self.blocked_reason() if blocked is None else blocked,
                       session_reviews=max(0, self.ledger.state.reviews - self.session_start), effect=self.effect)
        self.web.eval('window.SkyPost && window.SkyPost.update(' + json.dumps(payload) + ')')

    def open_view(self, view) -> None:
        if not mw.col:
            return
        self.ensure_dock()
        self.view = view
        self.dock.show()
        self.publish()

    def bridge(self, message: str):
        if not message.startswith('pip:'):
            return None
        try:
            command = json.loads(message[4:])
            action, value = command.get('action'), command.get('value')
            if action == 'ready':
                self.publish()
            elif action == 'pause':
                self.paused = not self.paused
            elif action == 'more':
                if self.side == 'question':
                    self.countdown.more_time()
            elif action == 'timer':
                self.ledger.settings['timer'] = not self.ledger.settings['timer']
            elif action == 'mode' and value in MODES:
                if not self.active or mw.reviewer.state != 'transition':
                    self.ledger.settings['mode'] = value
                    self.view = 'flight'
            elif action == 'restart':
                if not self.active or mw.reviewer.state != 'transition':
                    effect=self.ledger.restart()
                    self.countdown.elapsed=self.countdown.progress=0.0
                    self.view='flight'
                    self.effect_serial+=1
                    self.effect=dict(effect,serial=self.effect_serial)
            elif action == 'finish':
                if not self.active or mw.reviewer.state != 'transition':
                    effect = self.ledger.finish()
                    if effect:
                        self.countdown.elapsed = self.countdown.progress = 0.0
                        self.view = 'flight'
                        self.effect_serial += 1
                        self.effect = dict(effect, serial=self.effect_serial)
            elif action == 'view' and value in ('flight', 'route', 'wardrobe', 'settings'):
                self.view = value
            elif action == 'support':
                link = next((entry for entry in creator_links(PACK.get('creator_links', [])) if entry['id'] == value), None)
                if link:openLink(link['url'])
            elif action == 'audio':
                if not (self.ledger.settings['sound'] or self.ledger.settings['music']):
                    self.ledger.settings.update(sound=True, music=True, audio_muted=False)
                else:
                    self.ledger.settings['audio_muted'] = not self.ledger.settings['audio_muted']
            elif action == 'settings' and isinstance(value, dict):
                self.ledger.settings.update(settings_from(dict(self.ledger.settings, **value)))
                if 'seconds' in value and self.side == 'question':
                    self.countdown.retime(self.ledger.settings['seconds'], time.monotonic())
            elif action == 'equip' and value in self.ledger.payload()['unlocked']:
                if value in self.ledger.equipped:
                    self.ledger.equipped.remove(value)
                else:
                    self.ledger.equipped = equipment([*self.ledger.equipped, value])
            elif action == 'letter' and type(value) is int and 0 <= value <= self.ledger.state.completed_stops:
                if value not in self.ledger.letters_read:
                    self.ledger.letters_read.append(value)
            self.save()
            self.publish()
            if (self.active and mw.state == 'review' and
                    (action in ('pause', 'more', 'timer', 'mode', 'finish', 'restart', 'audio') or action == 'view' and value == 'flight')):
                mw.reviewer.web.setFocus()
        except (ValueError, TypeError, AttributeError) as error:
            LOG.warning('Ignored malformed Sky Post command: %s', error)
        return None

    def av_begin(self, *args):
        self.audio = True
        if self.active:self.publish()

    def av_end(self, *args):
        self.audio = False
        if self.active:self.publish()


def install() -> None:
    global controller
    mw.addonManager.setWebExports(__name__, r'web/.*\.(css|js|svg|html|json|wav)')
    controller = SkyPost()
    gui_hooks.theme_did_change.append(controller.publish)
    gui_hooks.profile_did_open.append(controller.profile_open)
    gui_hooks.profile_will_close.append(controller.profile_close)
    gui_hooks.state_did_change.append(controller.state_change)
    gui_hooks.reviewer_did_show_question.append(controller.question)
    gui_hooks.reviewer_did_show_answer.append(controller.answer)
    gui_hooks.reviewer_will_answer_card.append(controller.will_answer)
    gui_hooks.reviewer_did_answer_card.append(controller.did_answer)
    gui_hooks.operation_did_execute.append(controller.reconcile)
    gui_hooks.av_player_did_begin_playing.append(controller.av_begin)
    gui_hooks.av_player_did_end_playing.append(controller.av_end)
