#!/usr/bin/env python3
"""
Health Vibe AI - Production Database Migration CLI Tool
File: scripts/migrate.py

Usage:
  python scripts/migrate.py upgrade [--rev head]
  python scripts/migrate.py downgrade --rev <revision>
  python scripts/migrate.py current
  python scripts/migrate.py history
  python scripts/migrate.py dry-run [--start base] [--target head]
  python scripts/migrate.py check
"""

import sys
import os
import argparse

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Add repo root to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from backend.database.migration_manager import MigrationManager, ZeroDataLossViolation

def main():
    parser = argparse.ArgumentParser(description="Health Vibe AI Database Migration CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # Upgrade
    up_parser = subparsers.add_parser("upgrade", help="Upgrade database to revision")
    up_parser.add_argument("--rev", default="head", help="Target revision (default: head)")
    up_parser.add_argument("--skip-data-loss-check", action="store_true", help="Skip zero data loss verification")

    # Downgrade
    down_parser = subparsers.add_parser("downgrade", help="Downgrade database to revision")
    down_parser.add_argument("--rev", required=True, help="Target revision (or 'base')")

    # Current
    subparsers.add_parser("current", help="Display current database revision")

    # History
    subparsers.add_parser("history", help="List all migration revisions")

    # Dry-Run
    dry_parser = subparsers.add_parser("dry-run", help="Generate SQL DDL script without executing")
    dry_parser.add_argument("--start", default="base", help="Start revision (default: base)")
    dry_parser.add_argument("--target", default="head", help="Target revision (default: head)")

    # Check
    subparsers.add_parser("check", help="Verify connection and check if database is at head")

    args = parser.parse_args()
    manager = MigrationManager()

    try:
        if args.command == "upgrade":
            print(f"🚀 Upgrading database to revision: {args.rev}...")
            result = manager.upgrade(
                revision=args.rev,
                verify_data_loss=not args.skip_data_loss_check
            )
            print(f"✅ Upgrade successful! Current revision: {result['current_revision']}")

        elif args.command == "downgrade":
            print(f"⚠️ Downgrading database to revision: {args.rev}...")
            result = manager.downgrade(revision=args.rev)
            print(f"✅ Downgrade successful! Current revision: {result['current_revision']}")

        elif args.command == "current":
            current = manager.get_current_revision()
            head = manager.get_head_revision()
            print(f"📌 Current revision in DB: {current or 'None (unversioned)'}")
            print(f"🎯 Latest head revision:   {head}")

        elif args.command == "history":
            history = manager.get_history()
            print("📜 Migration Revisions Tree:")
            for item in history:
                print(f"  • [{item['revision']}] (Revises: {item['down_revision']}) - {item['description']}")

        elif args.command == "dry-run":
            sql = manager.generate_dry_run_sql(start_rev=args.start, target_rev=args.target)
            print(f"-- Dry-run SQL ({args.start} -> {args.target}):\n")
            print(sql)

        elif args.command == "check":
            current = manager.get_current_revision()
            head = manager.get_head_revision()
            is_at_head = (current == head)
            print(f"🔍 Migration Status: {'SYNCED WITH HEAD' if is_at_head else 'PENDING MIGRATIONS'}")
            print(f"   Current: {current} | Head: {head}")
            if not is_at_head:
                sys.exit(2)

    except ZeroDataLossViolation as e:
        print(f"\n❌ MIGRATION BLOCKED: Zero Patient Data Loss Violation:\n{e}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Migration Error: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
