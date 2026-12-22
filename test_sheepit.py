"""Run with: python3 -m unittest"""
import argparse
import importlib.machinery
import importlib.util
import json
import unittest
from datetime import datetime
from pathlib import Path

# The command has no .py ending, so it is loaded by path.
loader = importlib.machinery.SourceFileLoader("sheepit", str(Path(__file__).with_name("sheepit")))
sheepit = importlib.util.module_from_spec(importlib.util.spec_from_loader("sheepit", loader))
loader.exec_module(sheepit)


class NightWindow(unittest.TestCase):
    def window(self, start, end, now):
        begin, until = sheepit.night_window(
            sheepit.clock(start), sheepit.clock(end), datetime.fromisoformat("2026-12-" + now))
        return begin.strftime("%d %H:%M"), until.strftime("%d %H:%M")

    def test_waits_for_tonight(self):
        self.assertEqual(self.window("23:30", "08:00", "22T18:00"), ("22 23:30", "23 08:00"))

    def test_started_late_is_already_inside_the_night(self):
        self.assertEqual(self.window("23:30", "08:00", "22T23:50"), ("22 23:30", "23 08:00"))
        self.assertEqual(self.window("23:30", "08:00", "23T02:00"), ("22 23:30", "23 08:00"))

    def test_both_times_on_one_day(self):
        self.assertEqual(self.window("01:00", "07:00", "22T18:00"), ("23 01:00", "23 07:00"))
        self.assertEqual(self.window("13:00", "15:00", "22T12:00"), ("22 13:00", "22 15:00"))


class Frames(unittest.TestCase):
    def test_accepted(self):
        self.assertEqual(sheepit.parse_frames("5"), (5, 5, 1))
        self.assertEqual(sheepit.parse_frames("1-250"), (1, 250, 1))
        self.assertEqual(sheepit.parse_frames("1-250:2"), (1, 250, 2))

    def test_refused(self):
        for text in ("9-1", "1-5:0", "all", "-3"):
            with self.assertRaises(argparse.ArgumentTypeError):
                sheepit.parse_frames(text)


class PickBlend(unittest.TestCase):
    def test_names_the_choices_or_says_there_are_none(self):
        files = [{"path": name, "problem": None, "blend": {}} for name in ("a.blend", "b.blend")]
        self.assertEqual(sheepit.pick_blend(files, "b.blend"), ("b.blend", {}))
        with self.assertRaisesRegex(sheepit.Failure, "a.blend, b.blend"):
            sheepit.pick_blend(files, None)
        with self.assertRaisesRegex(sheepit.Failure, "no such .blend"):
            sheepit.pick_blend(files, "c.blend")


class Release(unittest.TestCase):
    def test_npm_package_and_command_have_one_version(self):
        package = json.loads(Path(__file__).with_name("package.json").read_text())
        self.assertEqual(package["version"], sheepit.VERSION)


if __name__ == "__main__":
    unittest.main()
