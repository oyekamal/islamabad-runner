#!/bin/bash
# One-shot: generate every missing banter clip with ElevenLabs once the monthly quota has reset, then rebuild banter.js.
# Scheduled via crontab for 2026-10-26 20:35 PKT. Resumable: safe to run again.
cd /home/oye/Documents/free_work/islamabad_runner || exit 1
set -a; . /home/oye/Documents/free_work/synctoon/.env; set +a
{
  date
  python3 tools/voice-banter.py
  python3 tools/banter-build.py
  date
} >> /tmp/ir_voice_banter.log 2>&1
