#!/usr/bin/env python3
"""Writes lib/reference.json from the CLI's own argument parser.

The reference page takes its usage lines and tables from that file, so they
cannot drift from the code. CI runs this with --check and fails on a difference.
"""
import argparse
import importlib.machinery
import importlib.util
import json
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
OUT = SITE / "lib" / "reference.json"

# The command has no .py ending, so it is loaded by path.
sys.dont_write_bytecode = True
loader = importlib.machinery.SourceFileLoader("sheepit", str(SITE.parent / "sheepit"))
sheepit = importlib.util.module_from_spec(importlib.util.spec_from_loader("sheepit", loader))
loader.exec_module(sheepit)


def argument(action):
    text = (action.help or "").replace(" (default: %(default)s)", "")
    flag = action.option_strings[0] if action.option_strings else ""
    takes_value = action.nargs != 0
    return {
        "name": flag or action.dest,
        "value": action.dest.upper() if flag and takes_value else "",
        "default": action.default if isinstance(action.default, str) else "",
        "description": text,
    }


def usage(path, parser):
    """argparse wraps and orders usage differently between Python versions, so it is built here."""
    parts = ["sheepit"] + path
    for action in parser._actions:
        if isinstance(action, argparse._HelpAction):
            continue
        row = argument(action)
        text = " ".join(filter(None, [row["name"] if action.option_strings else row["name"].upper(), row["value"]]))
        parts.append(text if action.required else "[%s]" % text)
    return " ".join(parts)


def walk(parser, path, about, found):
    groups = [action for action in parser._actions if isinstance(action, argparse._SubParsersAction)]
    if groups:
        abouts = {choice.dest: choice.help for choice in groups[0]._choices_actions}
        for name, child in groups[0].choices.items():
            walk(child, path + [name], abouts[name], found)
        return
    found[" ".join(path)] = {
        "usage": usage(path, parser), "about": about,
        "arguments": [argument(action) for action in parser._actions if not isinstance(action, argparse._HelpAction)]}


commands = {}
walk(sheepit.build_parser(), [], "", commands)
text = json.dumps(commands, indent=2) + "\n"
if "--check" in sys.argv:
    if OUT.read_text() != text:
        sys.exit("lib/reference.json is stale, run: python3 docs-site/scripts/gen-reference.py")
    print("reference.json matches the CLI")
else:
    OUT.write_text(text)
    print("wrote %d commands" % len(commands))
