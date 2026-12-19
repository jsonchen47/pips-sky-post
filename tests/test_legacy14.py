"""Freeze the complete prior flight rules while upgrading the current game."""
from dataclasses import asdict
import json
from pathlib import Path
import random
import subprocess
import unittest
from pips_sky_post.core import Game, review, fresh_run

class LegacyFourteen(unittest.TestCase):
    def test_previous_browser_and_authoritative_replay_still_agree(self):
        rng = random.Random(1407)
        events = [{'rating':rng.choice([1,2,3,4]),'kind':rng.choice(['new','learning','review','overdue']),
                   'mode':rng.choice(['distance','journey']),'seconds':rng.choice([0,4.5,5,9,10,30])} for _ in range(300)]
        game, expected = Game(distance=fresh_run('distance', rules_version=14), journey=fresh_run('journey', rules_version=14)), []
        for event in events:
            game, effect = review(game,event['rating'],event['kind'],event['mode'],14,event['seconds'])
            expected.append({'game':asdict(game),'effect':effect})
        result = subprocess.run(['node','tests/legacy14_parity.mjs'],cwd=Path(__file__).resolve().parents[1],input=json.dumps(events),text=True,capture_output=True,check=True)
        self.assertEqual(json.loads(result.stdout),expected)
