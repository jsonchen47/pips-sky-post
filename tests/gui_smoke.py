"""Real Anki + WebEngine QA, using only a temporary synthetic profile.

The installed Speed Focus source is read into the disposable test environment,
never bundled or modified in the personal add-on directory.
"""
from dataclasses import asdict
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import time
import traceback
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build
sys.path.insert(0, str(ROOT / 'pips_sky_post'))
from core import Game, Run, card_kind, review as expected_review, finish_flight

os.environ.setdefault('QT_QPA_PLATFORM', 'offscreen')
os.environ.setdefault('QTWEBENGINE_CHROMIUM_FLAGS', '--disable-gpu')
import aqt
from aqt import gui_hooks
from aqt.theme import Theme, theme_manager
from aqt.reviewer import Reviewer
HAS_NATIVE_ADVANCE = callable(getattr(Reviewer, "auto_advance_if_enabled", None))
from aqt.profiles import ProfileManager
from aqt.qt import QApplication, QDialog, QTimer, Qt
from anki.collection import Collection

FSRS = '--fsrs' in sys.argv
SUFFIX = (os.getenv('PIP_QA_VERSION', '') + '-' if os.getenv('PIP_QA_VERSION') else '') + ('fsrs' if FSRS else 'sm2') + ('-quick' if '--quick' in sys.argv else '')
ARTIFACTS = ROOT / 'test-results'
ARTIFACTS.mkdir(exist_ok=True)
tmp = tempfile.TemporaryDirectory(prefix='pips-sky-post-qa-')
base = Path(tmp.name)
pm = ProfileManager(base)
pm.setupMeta()
pm.meta.update(defaultLang='en_US', firstRun=False, check_for_updates=False, updates=False,
               last_addon_update_check=int(time.time()))
pm.create('Sky Post QA')
pm.load('Sky Post QA')
pm.profile.update(autoSync=False, syncKey=None)
pm.save()
pm.db.close()
profile = base / 'Sky Post QA'
profile.mkdir(exist_ok=True)
col = Collection(str(profile / 'collection.anki2'))
col.set_config('fsrs', FSRS)
typed = col.models.copy(col.models.by_name('Basic'))
typed['name'] = 'Sky Post Typed'
typed['tmpls'][0]['qfmt'] = '{{Front}}<br>{{type:Back}}'
typed['tmpls'][0]['afmt'] = '{{FrontSide}}<hr id=answer>{{Back}}'
col.models.save(typed)
cases = []
specials = {}
definitions = [
    ('new_good', 0, 3), ('new_again', 0, 1), ('learning_again', 1, 1),
    ('relearning_again', 3, 1), ('review_hard', 2, 2), ('review_easy', 2, 4),
    ('review_again', 2, 1), ('cloze', 0, 3), ('image', 0, 3),
    ('audio', 0, 3), ('typed', 0, 3), ('review_good', 2, 3),
    ('overdue_good', 2, 3), ('overdue_again', 2, 1), ('almost_overdue', 2, 3), ('long_interval', 2, 3),
]
if '--quick' in sys.argv:
    definitions = [item for item in definitions if item[0] in ('new_good', 'review_hard', 'typed')]
for name, card_type, rating in definitions + [('timer', 0, 3), ('restart', 0, 3), ('launch', 0, 3), ('rocket', 2, 1), ('journey-final', 2, 1), ('landing-score', 0, 3), ('glide-shield', 2, 1)]:
    did = col.decks.id('QA ' + name)
    model = typed if name == 'typed' else col.models.by_name('Cloze' if name == 'cloze' else 'Basic')
    note = col.new_note(model)
    if name == 'cloze':
        note['Text'] = 'Collagen synthesis requires {{c1::vitamin C}}.'
    else:
        note['Front'] = 'Which vitamin is needed for collagen synthesis?'
        note['Back'] = 'Vitamin C'
        if name == 'image':
            media = Path(col.media.dir())
            (media / 'pip-qa.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="70"><path fill="#56877a" d="m0 60 40-45 35 25 35-35 50 55Z"/></svg>')
            note['Front'] += '<br><img src="pip-qa.svg">'
        if name == 'audio':
            import wave
            with wave.open(str(Path(col.media.dir()) / 'pip-qa.wav'), 'w') as wav:
                wav.setparams((1, 2, 8000, 0, 'NONE', 'not compressed'))
                wav.writeframes(b'\0\0' * 800)
            note['Front'] += '[sound:pip-qa.wav]'
    col.add_note(note, did)
    card = note.cards()[0]
    if card_type == 2:
        card.type = card.queue = 2
        card.reps, card.ivl, card.factor = 10, 20, 2500
        card.due = col.sched.today - {'overdue_good':60,'overdue_again':120,'almost_overdue':59}.get(name,0)
        if name=='long_interval':card.ivl=365
        col.update_card(card)
    elif card_type in (1, 3):
        card.type, card.queue = card_type, 1
        card.due, card.left = int(time.time()) - 5, 1001
        col.update_card(card)
    item = dict(name=name, type=card_type, rating=rating, cid=card.id, did=did, kind='overdue' if name in ('overdue_good','overdue_again') else card_kind(card_type), overdue_days={'overdue_good':60,'overdue_again':120,'almost_overdue':59}.get(name,0))
    if name not in [case[0] for case in definitions]:
        specials[name] = item
        if name == 'timer': timer_case = item
    else:
        cases.append(item)
# Use test-only card styling, never apply it to a personal note type.
for model in col.models.all():
    model['css'] = '.card {font:24px Georgia;text-align:center;background:#f4ebd8;color:#233641;padding:45px 25px;line-height:1.5} #answer{border:0;border-top:1px solid #d9d2bf;margin:40px 0} img{max-width:90%}'
    col.models.save(model)
# Establish rapid timer settings before Anki creates scheduler queues.
conf = col.decks.config_dict_for_deck_id(timer_case['did'])
conf.update(autoAnswer=1, autoAgain=1, autoAlert=0)
col.decks.update_config(conf)
col.close()
addon_dir = base / 'addons21' / 'pips_sky_post'
addon_dir.mkdir(parents=True)
package = build(base / "packages")
with zipfile.ZipFile(package) as archive:
    archive.extractall(addon_dir)
(addon_dir / 'meta.json').write_text(json.dumps({'name': "Pip's Sky Post", 'disabled': False}))
speed_source = Path.home() / 'Library/Application Support/Anki2/addons21/1046608507'
if speed_source.exists():
    speed_dest = base / 'addons21/1046608507'
    shutil.copytree(speed_source, speed_dest, ignore=shutil.ignore_patterns('__pycache__', 'user_files'))
    (speed_dest / 'meta.json').write_text(json.dumps({'name': 'Speed Focus Mode QA', 'disabled': False}))

report = {'anki_version': aqt.appVersion, 'scheduler': SUFFIX, 'isolated_profile': True,
          'cases': [], 'checks': [], 'speed_focus_present': speed_source.exists(), 'native_auto_advance': HAS_NATIVE_ADVANCE}
stage, expected, finished = 0, Game(), False
theme_checked = False
theme_original = False
theme_preference = None
queued = set()
last_before = None
before_timer_count = 0


last_submission_glide = 0
last_submission_timed = False

def capture_submission(handled, reviewer, card):
    global last_submission_glide, last_submission_timed
    last_submission_glide = round(controller().countdown.elapsed, 3)
    last_submission_timed = controller().snapshot.get('timed', controller().ledger.settings['timer'])
    return handled

def review(game, rating, kind, mode='distance'):
    return expected_review(game, rating, kind, mode, glide_seconds=last_submission_glide,timed=last_submission_timed)

def controller():
    return sys.modules['pips_sky_post.integration'].controller


def finish(error=None):
    global finished
    if finished:
        return
    finished = True
    report['passed'] = error is None
    if error:
        report['error'] = error
        report['diagnostic'] = {'stage': stage, 'queued': list(queued), 'state': aqt.mw.state,
                                'reviewer_state': aqt.mw.reviewer.state,
                                'card': aqt.mw.reviewer.card.id if aqt.mw.reviewer.card else None}
        aqt.mw.grab().save(str(ARTIFACTS / f'failure-{SUFFIX}.png'))
    (ARTIFACTS / f'gui-{SUFFIX}.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2), flush=True)
    QTimer.singleShot(0, aqt.mw.unloadProfileAndExit)


def safe(fn):
    def call(*args):
        if finished:
            return
        try:
            return fn(*args)
        except Exception:
            finish(traceback.format_exc())
    return call


def later(ms, fn):
    QTimer.singleShot(ms, safe(fn))


@safe
def start_case():
    print('START', stage, flush=True)
    if stage == len(cases):
        test_undo()
        return
    case = cases[stage]
    if stage==1:
        saved=controller().ledger.state
        aqt.mw.moveToState('deckBrowser')
        assert controller().ledger.state==saved
        assert not controller().dock.isVisible()
        report['checks'].append('Returning to the main deck screen preserves the flight')
    aqt.mw.col.decks.select(case['did'])
    if aqt.mw.state != 'overview':
        aqt.mw.moveToState('overview')
    # Overview's WebEngine navigation finishes asynchronously. Do not replace
    # it with a reviewer while that document is still loading.
    assert controller().dock.isVisible() and not controller().active
    if stage==0:
        assert controller().ledger.state.distance.phase=='ready'
        report['checks'].append('Selecting a deck opens the sidebar on the launchpad before studying')
    later(1100, lambda: aqt.mw.moveToState('review'))


@safe
def question(card):
    print('QUESTION', stage, card.id, flush=True)
    if stage >= len(cases) or card.id != cases[stage]['cid'] or stage in queued:
        return
    queued.add(stage)
    later(350, ready_to_reveal)


@safe
def ready_to_reveal():
    global theme_checked, theme_original
    print('REVEAL', stage, flush=True)
    print('WEB', aqt.mw.web._domDone, len(aqt.mw.web._pendingActions), aqt.mw.web.url().toString(), flush=True)
    aqt.mw.web.page().runJavaScript("({qa:!!document.getElementById('qa'),show:typeof _showAnswer,url:location.href})", lambda value: print('DIRECT',value,flush=True))
    c, case = controller(), cases[stage]
    assert c.active and c.snapshot['card_kind'] == case['kind']
    assert c.snapshot['overdue_days'] == case['overdue_days']
    assert not getattr(aqt.mw.reviewer, 'auto_advance_enabled', False)
    if not theme_checked:
        assert c.countdown.total == c.ledger.settings['seconds'] == 15
        report['checks'].append('A fresh profile starts a native question with a 15-second countdown')
        c.web.evalWithCallback("({ready:!!document.getElementById('flight-sky'),theme:document.documentElement.dataset.theme})", safe(begin_theme_test))
        return
    if case['name'] == 'typed':
        c.ledger.settings['timer'] = True
        aqt.mw.reviewer.web.eval("document.getElementById('typeans').focus()")
        later(400, check_typing)
        return
    aqt.mw.reviewer.web.evalWithCallback("typeof _showAnswer === 'function'", safe(lambda ready: aqt.mw.reviewer._showAnswer() if ready else later(100, ready_to_reveal)))


@safe
def check_typing():
    c = controller()
    assert c.typing and c.blocked_reason() == 'Take your time typing', (c.typing, c.blocked_reason())
    before = c.countdown.remaining
    def done():
        assert abs(c.countdown.remaining - before) < .01
        report['checks'].append('Typed-answer input pauses countdown')
        c.ledger.settings['timer'] = False
        aqt.mw.reviewer._showAnswer()
    later(400, done)


@safe
def answer(card):
    if stage >= len(cases) or card.id != cases[stage]['cid']:
        return
    later(250, check_buttons)


@safe
def check_buttons():
    reviewer = aqt.mw.reviewer
    if reviewer.state != 'answer' or not reviewer._states_mutated:
        later(100, check_buttons)
        return
    reviewer.bottom.web.evalWithCallback('Array.from(document.querySelectorAll("button[data-ease]")).map(b=>b.innerText)', safe(got_buttons))


@safe
def got_buttons(labels):
    print('BUTTONS', stage, flush=True)
    assert len(labels) == 4, labels
    case = cases[stage]
    report['cases'].append(dict(case, button_labels=labels))
    if stage == 0:
        aqt.mw.grab().save(str(ARTIFACTS / f'review-{SUFFIX}.png'))
        controller().web.evalWithCallback("({title:document.querySelector('.wordmark').innerText,svg:!!document.querySelector('#scene svg'),button:document.getElementById('timer-button').innerText,height:document.getElementById('altimeter').getAttribute('aria-valuenow'),errors:window.__skyErrors||[]})", safe(check_render))
    if stage != 0:
        aqt.mw.reviewer._answerCard(case['rating'])


@safe
def check_render(value):
    if not value['svg']:
        later(100, lambda: controller().web.evalWithCallback("({title:document.querySelector('.wordmark').innerText,svg:!!document.querySelector('#scene svg'),height:document.getElementById('altimeter').getAttribute('aria-valuenow')})", safe(check_render)))
        return
    assert 'Sky Post' in value['title'], value
    assert value['height'] is not None and 0 <= int(value['height']), value
    report['checks'].append('Game scene, ground-clearance display and native answer buttons rendered')
    aqt.mw.grab().save(str(ARTIFACTS / f'review-{SUFFIX}.png'))
    aqt.mw.reviewer.bottom.web.eval("""document.querySelector('button[data-ease="3"]').click()""")


@safe
def begin_theme_test(value):
    global theme_checked, theme_original, theme_preference
    # Wait for the asset-backed view, rather than racing its first render.
    if not value or not value.get('ready') or not value.get('theme'):
        later(100, ready_to_reveal)
        return
    theme_checked = True
    theme_original = theme_manager.night_mode
    theme_preference = aqt.mw.pm.theme()
    aqt.mw.pm.set_theme(Theme.LIGHT if theme_original else Theme.DARK)
    theme_manager.apply_style()
    later(350, lambda: controller().web.evalWithCallback("document.documentElement.dataset.theme", safe(check_theme_dark)))


@safe
def check_theme_dark(value):
    assert value == ('light' if theme_original else 'dark'), value
    aqt.mw.pm.set_theme(theme_preference)
    theme_manager.apply_style()
    later(200, lambda: controller().web.evalWithCallback("({theme:document.documentElement.dataset.theme,ratio:document.getElementById('scene-wrap').getBoundingClientRect().height/innerHeight})", safe(check_theme_restored)))


@safe
def check_theme_restored(value):
    assert value['theme'] == ('dark' if theme_original else 'light'), value
    assert value['ratio'] > .58, value
    report['checks'].append('Anki theme changes update the game live; the flight fills most of the sidebar')
    ready_to_reveal()


@safe
def answered(reviewer, card, ease):
    global expected, last_before
    if stage >= len(cases) or card.id != cases[stage]['cid']:
        return
    case = cases[stage]
    last_before = expected
    expected, _ = review(expected, ease, case['kind'])
    later(30, verify_reward)


@safe
def verify_reward():
    global stage
    print('REWARD', stage, flush=True)
    c = controller()
    assert asdict(c.ledger.state) == asdict(expected), (c.ledger.state, expected)
    case = cases[stage]
    latest = aqt.mw.col.db.scalar('select ease from revlog where cid=? order by id desc limit 1', case['cid'])
    assert latest == case['rating'], (latest, case)
    # Leaving review restores compatibility functions before starting a new deck.
    if aqt.mw.state != 'overview':
        aqt.mw.moveToState('overview')
    stage += 1
    later(500, start_case)


@safe
def test_undo():
    aqt.mw.undo()
    later(500, check_undo)


@safe
def check_undo():
    assert asdict(controller().ledger.state) == asdict(last_before), (controller().ledger.state, last_before)
    aqt.mw.redo()
    later(500, check_redo)


@safe
def check_redo():
    assert asdict(controller().ledger.state) == asdict(expected)
    report['checks'].append('Native review undo/redo restores matching flight state')
    # Force a local save reload with the actual persisted journal.
    c = controller()
    reloaded = type(c.ledger).load(c.path)
    assert asdict(reloaded.state) == asdict(expected)
    report['checks'].append('Actual profile save reload preserves rewards')
    aqt.mw.col.decks.select(timer_case['did'])
    aqt.mw.moveToState('overview')
    later(1100, lambda: aqt.mw.moveToState('review'))
    later(1900, begin_timer_tests)


@safe
def begin_timer_tests():
    global before_timer_count
    c = controller()
    before_timer_count = aqt.mw.col.db.scalar('select count(*) from revlog')
    c.enable_action.setChecked(False)
    c.enable(False)
    if HAS_NATIVE_ADVANCE:
        aqt.mw.reviewer.auto_advance_enabled = True
    c.enable_action.setChecked(True)
    c.enable(True)
    assert c.ownership.previous_native == HAS_NATIVE_ADVANCE
    assert not getattr(aqt.mw.reviewer, 'auto_advance_enabled', False)
    # Configure the real installed Speed Focus to reveal/rate rapidly. Its
    # functions must be suppressed only while the game owns the timer.
    c.ledger.settings.update(timer=True, seconds=3)
    c.question(aqt.mw.reviewer.card)
    QApplication.setActiveWindow(aqt.mw)
    aqt.mw.activateWindow()
    c.paused = True
    remaining = c.countdown.remaining
    def paused():
        assert c.countdown.remaining == remaining
        c.paused = False
        c.bridge('pip:{"action":"more"}')
        assert c.countdown.remaining >= 12.9
        c.countdown.start(3, time.monotonic())
        report['checks'].append('Pause and More Time preserve manual grading')
        test_audio_pause()
    later(400, paused)


@safe
def test_audio_pause():
    c = controller()
    c.ledger.settings.update(sound=True, music=True, audio_muted=False)
    c.publish()
    c.av_begin(None, None)
    before = c.countdown.remaining
    def end_audio():
        assert abs(c.countdown.remaining - before) < .01
        c.web.evalWithCallback("({audio:SkyPost.getState().card_audio,status:SkyAudio.status()})", safe(check_card_audio_hold))
    later(400, end_audio)


@safe
def check_card_audio_hold(value):
    assert value['audio'] and not value['status']['musicRunning'] and value['status']['voices'] == 0, value
    c = controller()
    c.av_end(None)
    report['checks'].append('Audio playback hooks pause countdown and silence game music/effects immediately')
    c.ledger.settings.update(sound=True,music=True,audio_muted=False,sound_volume=3,music_volume=3,timer=False)
    c.audio_test_started=time.monotonic()
    c.publish()
    later(450,lambda:c.web.evalWithCallback('SkyAudio.status()',safe(check_buffered_music)))


@safe
def check_buffered_music(value):
    c=controller()
    if value['loading'] and not value['error'] and time.monotonic()-c.audio_test_started<5:
        later(100,lambda:c.web.evalWithCallback('SkyAudio.status()',safe(check_buffered_music)))
        return
    assert value['musicRunning'] and value['voices']==1 and value['buffered'] and not value['error'],value
    report['checks'].append('Native WebEngine loads the bundled WAV and plays music as one buffered voice')
    c=controller();c.ledger.settings['music']=False;c.publish()
    later(220,lambda:c.web.evalWithCallback('SkyAudio.status()',safe(check_idle_audio)))


@safe
def check_idle_audio(value):
    assert value['voices']==0 and value['contextState']=='suspended',value
    c=controller();c.web.eval('SkyAudio.unlock();SkyAudio.sync(SkyPost.getState())')
    later(150,lambda:c.web.evalWithCallback('SkyAudio.status()',safe(check_idle_after_unlock)))


@safe
def check_idle_after_unlock(value):
    assert value['voices']==0 and value['contextState']=='suspended',value
    report['checks'].append('Native effects-only idle stays suspended on focus-style unlock without opening the audio device')
    c=controller();c.ledger.settings.update(sound=False,music=False,timer=True)
    module = sys.modules[type(c).__module__]
    original_open, opened = module.openLink, []
    module.openLink = opened.append
    try:
        c.bridge('pip:' + json.dumps({'action': 'support', 'value': 'tip'}))
        c.bridge('pip:' + json.dumps({'action': 'support', 'value': 'https://example.org'}))
    finally:
        module.openLink = original_open
    assert opened == ['https://ko-fi.com/jaysun47'], opened
    report['checks'].append('Support opens only the configured Ko-fi page; arbitrary link values are ignored')
    test_focus_pause()


@safe
def test_focus_pause():
    c = controller()
    QApplication.setActiveWindow(None)
    before = c.countdown.remaining
    def restore_focus():
        assert abs(c.countdown.remaining - before) < .01
        QApplication.setActiveWindow(aqt.mw)
        report['checks'].append('Loss of window focus pauses countdown')
        test_modal_pause()
    later(400, restore_focus)


@safe
def test_modal_pause():
    c = controller()
    dialog = QDialog(aqt.mw)
    dialog.setModal(True)
    dialog.show()
    before = c.countdown.remaining
    def close_dialog():
        assert abs(c.countdown.remaining - before) < .01
        dialog.close()
        QApplication.setActiveWindow(aqt.mw)
        report['checks'].append('Modal dialogs pause countdown')
        c.countdown.start(3, time.monotonic())
        later(1400, speed_focus_waited)
    later(400, close_dialog)


@safe
def speed_focus_waited():
    c = controller()
    assert aqt.mw.reviewer.state == 'question', (aqt.mw.reviewer.state, c.blocked_reason())
    assert aqt.mw.col.db.scalar('select count(*) from revlog') == before_timer_count
    report['checks'].append('Speed Focus 1-second reveal/answer suppressed during game')
    later(2300, timer_revealed)


@safe
def timer_revealed():
    c = controller()
    assert aqt.mw.reviewer.state == 'answer', (aqt.mw.reviewer.state, c.countdown.remaining, c.blocked_reason())
    assert c.countdown.fired and not c.countdown.running
    assert aqt.mw.col.db.scalar('select count(*) from revlog') == before_timer_count
    assert asdict(c.ledger.state) == asdict(expected)
    report['checks'].append('Countdown reveals once and never grades or changes rewards')
    later(1500, timer_still_manual)


@safe
def timer_still_manual():
    c = controller()
    assert aqt.mw.reviewer.state == 'answer'
    assert aqt.mw.col.db.scalar('select count(*) from revlog') == before_timer_count
    # Inspect all four alternate views and ensure the native Qt dock responds.
    c.open_view('route')
    later(300, capture_route)


@safe
def capture_route():
    c = controller()
    c.web.grab().save(str(ARTIFACTS / f'route-{SUFFIX}.png'))
    c.open_view('wardrobe')
    later(250, capture_wardrobe)


@safe
def capture_wardrobe():
    c = controller()
    c.web.grab().save(str(ARTIFACTS / f'wardrobe-{SUFFIX}.png'))
    c.open_view('settings')
    later(250, capture_settings)


@safe
def capture_settings():
    c = controller()
    c.web.grab().save(str(ARTIFACTS / f'settings-{SUFFIX}.png'))
    c.open_view('flight')
    aqt.mw.resize(950, 850)
    later(400, capture_narrow)


@safe
def capture_narrow():
    c = controller()
    assert aqt.mw.dockWidgetArea(c.dock) == Qt.DockWidgetArea.BottomDockWidgetArea
    aqt.mw.grab().save(str(ARTIFACTS / f'review-narrow-{SUFFIX}.png'))
    report['checks'].append('Responsive bottom dock and Route/Wardrobe/Settings rendered')
    aqt.mw.reviewer._answerCard(3)
    later(300, finish_timeout_rating)


@safe
def finish_timeout_rating():
    global timed_game, ended_game
    c = controller()
    timed_game, _ = review(expected, 3, 'new')
    assert asdict(c.ledger.state) == asdict(timed_game)
    report['checks'].append('Manual correct recall after timeout earns full protected reward')
    c.ledger.settings['timer'] = False
    c.bridge('pip:{"action":"finish"}')
    ended_game, _ = finish_flight(timed_game)
    assert asdict(c.ledger.state) == asdict(ended_game)
    assert c.ledger.state.distance.phase == 'finished'
    later(200, check_finish_screen)


@safe
def check_finish_screen():
    c = controller()
    c.web.evalWithCallback("!document.getElementById('celebration').hidden", safe(lambda visible: finish_screen_seen(visible)))


@safe
def finish_screen_seen(visible):
    assert visible
    assert aqt.mw.reviewer.state == 'question'
    report['checks'].append('Manual finish celebrates while the next native card remains available')
    c = controller()
    c.ledger.settings['timer'] = True
    remaining = c.countdown.remaining
    def held():
        assert c.countdown.remaining == remaining
        report['checks'].append('Celebration holds the next question countdown until the next rating')
        c.ledger.settings['timer'] = False
        aqt.mw.undo()
        later(450, check_finish_undo)
    later(400, held)


@safe
def check_finish_undo():
    assert asdict(controller().ledger.state) == asdict(expected), {'actual': asdict(controller().ledger.state), 'expected': asdict(expected), 'events': controller().ledger.events, 'undo': str(aqt.mw.col.undo_status())}
    aqt.mw.redo()
    later(450, check_finish_redo)


@safe
def check_finish_redo():
    assert asdict(controller().ledger.state) == asdict(ended_game)
    report['checks'].append('Native undo/redo includes anchored finishes and personal-best updates')
    c = controller()
    c.bridge('pip:{"action":"mode","value":"journey"}')
    before = c.ledger.state
    category = card_kind(aqt.mw.reviewer.card.type)
    def done():
        global after_journey
        after_journey, _ = review(before, 3, category, 'journey')
        assert asdict(c.ledger.state) == asdict(after_journey)
        assert c.ledger.state.distance.phase == 'finished'
        report['checks'].append('A native Journey review preserves the separate finished Distance run')
        c.bridge('pip:{"action":"mode","value":"distance"}')
        open_special('restart', restart_ready)
    grade_current(3, done)


def grade_current(rating, done):
    reviewer = aqt.mw.reviewer
    if reviewer.state == 'question': reviewer._showAnswer()
    def ready():
        if not reviewer._states_mutated:
            later(50, ready)
            return
        reviewer._answerCard(rating)
        later(300, done)
    later(200, ready)


def open_special(name, ready):
    aqt.mw.col.decks.select(specials[name]['did'])
    if aqt.mw.state != 'overview': aqt.mw.moveToState('overview')
    later(1100, lambda: aqt.mw.moveToState('review'))
    later(1750, ready)


@safe
def restart_ready():
    assert controller().ledger.state.distance.phase == 'finished'
    def done():
        c = controller()
        correct, _ = review(after_journey, 3, 'new', 'distance')
        assert asdict(c.ledger.state) == asdict(correct)
        assert c.ledger.state.distance.reviews == 1
        assert c.ledger.state.distance.phase == 'ready'
        assert c.ledger.state.distance.lift == 0
        report['checks'].append('First native correct rating after a score returns to the launchpad exactly once')
        c.web.evalWithCallback("!document.getElementById('celebration').hidden", safe(lambda visible: launchpad_seen(visible)))
    grade_current(3, done)


@safe
def launchpad_seen(celebration_visible):
    assert not celebration_visible
    open_special('launch', launch_ready)


@safe
def launch_ready():
    c = controller()
    before = c.ledger.state
    assert before.distance.phase == 'ready'
    def done():
        expected_launch, _ = review(before, 3, 'new')
        assert asdict(c.ledger.state) == asdict(expected_launch)
        assert c.ledger.state.distance.phase == 'flying'
        assert c.ledger.state.distance.lift == 100
        report['checks'].append('A separate native correct answer launches from the pad without a rescue charge')
        c.ledger.compact()
        c.ledger.base.distance = Run(lift=20, rockets=0, distance=580, reviews=29, run_id=10)
        c.ledger._cached = None
        c.save()
        open_special('rocket', rocket_ready)
    grade_current(3, done)


@safe
def rocket_ready():
    global rocket_before
    rocket_before = controller().ledger.state
    grade_current(1, rocket_finished)


@safe
def rocket_finished():
    global rocket_after
    c = controller()
    rocket_after, _ = review(rocket_before, 1, 'review')
    assert asdict(c.ledger.state) == asdict(rocket_after)
    assert c.ledger.state.distance.phase == 'landed'
    later(250, capture_rocket_end)


@safe
def capture_rocket_end():
    controller().web.grab().save(str(ARTIFACTS / f'distance-score-{SUFFIX}.png'))
    aqt.mw.undo()
    later(400, rocket_undo)


@safe
def rocket_undo():
    assert asdict(controller().ledger.state) == asdict(rocket_before)
    aqt.mw.redo()
    later(400, rocket_redo)


@safe
def rocket_redo():
    c = controller()
    assert asdict(c.ledger.state) == asdict(rocket_after)
    report['checks'].append('Last unrescued native landing waits for score acknowledgment and survives undo/redo')
    open_special('landing-score', landing_score_ready)


@safe
def landing_score_ready():
    c=controller();before=c.ledger.state
    assert before.distance.phase=='landed'
    def shown():
        result,_=review(before,3,'new')
        assert asdict(c.ledger.state)==asdict(result)
        assert result.distance.phase=='finished'
        report['checks'].append('A separate native correct answer reveals the final score before the launchpad')
        begin_glide_test()
    grade_current(3,shown)


@safe
def begin_glide_test():
    c=controller();c.ledger.compact()
    c.ledger.base.distance=Run(lift=100,peak_lift=100,distance=1000,run_id=100,pickup_kind='shield',pickup_distance=1010,pickup_height=960)
    c.ledger._cached=None;c.save()
    open_special('glide-shield',glide_shield_ready)


@safe
def glide_shield_ready():
    global glide_before
    c=controller();glide_before=c.ledger.state
    c.countdown.elapsed=5.;c.ledger.settings['timer']=False;c.publish()
    later(200,lambda:c.web.evalWithCallback("({shield:document.getElementById('shield-label').innerText,feedback:document.getElementById('feedback').innerText})",safe(glide_shield_visible)))


@safe
def glide_shield_visible(value):
    assert 'Full shield' in value['shield'] and 'Glide catch' in value['feedback'],value
    assert controller().ledger.state==glide_before
    report['checks'].append('A waiting-time native pickup updates the scene before grading without editing saved progress')
    grade_current(1,glide_shield_graded)


@safe
def glide_shield_graded():
    global glide_after
    c=controller();glide_after,effect=review(glide_before,1,'review')
    assert c.ledger.state==glide_after
    assert effect['shield_used'] and len(effect['glide_events'])==1
    assert glide_after.distance.lift==97 and glide_after.distance.distance==1038
    report['checks'].append('The native Again submission commits a glide shield once and protects that same answer')
    aqt.mw.undo();later(400,glide_undo)


@safe
def glide_undo():
    assert controller().ledger.state==glide_before
    aqt.mw.redo();later(400,glide_redo)


@safe
def glide_redo():
    assert controller().ledger.state==glide_after
    report['checks'].append('Native undo/redo restores the glide contact, shield and bonus distance exactly once')
    begin_final_journey()


@safe
def begin_final_journey():
    c=controller()
    c.ledger.compact()
    c.ledger.base.journey = Run(lift=20, rockets=0, level=3, reviews=69)
    c.ledger.base.completed_stops = 3
    c.ledger._cached = None
    c.bridge('pip:{"action":"mode","value":"journey"}')
    open_special('journey-final', journey_final_ready)


@safe
def journey_final_ready():
    global journey_before
    journey_before = controller().ledger.state
    grade_current(1, journey_final_done)


@safe
def journey_final_done():
    global journey_after
    c = controller()
    journey_after, effect = review(journey_before, 1, 'review', 'journey')
    assert asdict(c.ledger.state) == asdict(journey_after)
    assert c.ledger.state.journey.phase == 'journey_clear'
    assert c.ledger.state.journey.rockets == 0
    later(250, capture_journey_end)


@safe
def capture_journey_end():
    controller().web.grab().save(str(ARTIFACTS / f'journey-score-{SUFFIX}.png'))
    aqt.mw.undo()
    later(400, journey_undo)


@safe
def journey_undo():
    assert asdict(controller().ledger.state) == asdict(journey_before)
    aqt.mw.redo()
    later(400, journey_redo)


@safe
def journey_redo():
    c = controller()
    assert asdict(c.ledger.state) == asdict(journey_after)
    report['checks'].append('Native last-card Journey victory precedes defeat and survives undo/redo')
    c.enable_action.setChecked(False)
    c.enable(False)
    if HAS_NATIVE_ADVANCE:
        assert aqt.mw.reviewer.auto_advance_enabled
    else:
        assert not hasattr(aqt.mw.reviewer, 'auto_advance_enabled')
    sfm = sys.modules.get('1046608507.reviewer')
    if sfm: assert not hasattr(sfm.set_answer_timeouts, '__wrapped__')
    report['checks'].append('Disabling game restores native and Speed Focus timer functions')
    saved = c.path.read_bytes()
    result = aqt.mw.addonManager.install(str(package))
    assert result.compatible, result
    assert c.path.read_bytes() == saved
    report['checks'].append('Native archive installer accepts the package and preserves game saves')
    finish()


@safe
def profile_open():
    assert str(base) in aqt.mw.col.path
    aqt.mw.resize(1320, 900)
    aqt.mw.activateWindow()
    QApplication.setActiveWindow(aqt.mw)
    if os.getenv('PIP_QA_VERSION') and Path('/usr/bin/afplay').is_file():
        from aqt.sound import SimpleProcessPlayer, SoundOrVideoTag, av_player
        class QAPlayer(SimpleProcessPlayer):
            args = ['/usr/bin/afplay']
            env = None
            def rank_for_tag(self, tag):
                return 100 if isinstance(tag, SoundOrVideoTag) and tag.filename.endswith('pip-qa.wav') else None
        av_player.players.append(QAPlayer(aqt.mw.taskman, aqt.mw.col.media.dir()))
        report['synthetic_wav_player'] = 'macOS afplay through native Anki AV queue'
    controller().ledger.settings['timer'] = False
    later(1500, start_case)


gui_hooks.profile_did_open.append(lambda: later(100, profile_open))
gui_hooks.reviewer_did_show_question.append(question)
gui_hooks.reviewer_did_show_answer.append(answer)
gui_hooks.reviewer_did_answer_card.append(answered)
gui_hooks.reviewer_will_answer_card.append(capture_submission)
# Suppress version-check network/UI only in this disposable QA process.
import aqt.update
if hasattr(aqt.update, 'check_for_update'):
    aqt.update.check_for_update = lambda: None
if hasattr(aqt.update, 'LatestVersionFinder'):
    aqt.update.LatestVersionFinder.run = lambda self: None

aqt.AnkiApp.KEY = 'pips-sky-post-qa-' + str(os.getpid())
original_init = aqt.AnkiApp.__init__
def app_init(self, argv, *args, **kwargs):
    original_init(self, argv, *args, **kwargs)
    QTimer.singleShot(150000, lambda: finish('GUI smoke test timed out'))
aqt.AnkiApp.__init__ = app_init
app = aqt._run(['anki', '-b', str(base), '-p', 'Sky Post QA', '-l', 'en'], exec=False)
if app is None:
    raise RuntimeError('No isolated Anki app created')
app.exec()
sys.exit(0 if report.get('passed') else 1)
