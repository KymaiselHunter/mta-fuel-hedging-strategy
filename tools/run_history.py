"""Save validated preparation runs; original Excel datasets are never edited."""
from pathlib import Path
from datetime import datetime, timezone
import csv
import hashlib
import json
import shutil
import uuid


def digest(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def read_json(path, default=None):
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else default


def atomic_json(path, value):
    pending = path.with_name(path.name + '.pending')
    pending.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')
    pending.replace(path)


def csv_rows(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def write_csv(path, records, fields):
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(records)


def save_run(base, prepared, *, source_manifest, notebook_path, method_version,
             run_note, join_rules, run_kind='completed', publish=True):
    """Archive one validated run, compare it with its predecessor, then publish outputs.

    prepared contains this run's data/, audit/, figures/ in a temporary directory.
    The saved notebook copy is source-only, because an open notebook may not yet
    have saved its displayed outputs. Save the working notebook before Run All.
    """
    base, prepared, notebook_path = map(Path, [base, prepared, notebook_path])
    validations = csv_rows(prepared / 'audit' / 'validation_checks.csv')
    if not validations or any(row.get('result') != 'PASS' for row in validations):
        raise ValueError('Validation failed: previous published results and history were not changed.')
    if not run_note.strip() or not method_version.strip():
        raise ValueError('Set METHOD_VERSION and RUN_NOTE before saving a run.')
    for item in source_manifest:
        name = item['filename']
        if Path(name).name != name or digest(base / 'raw' / name) != item['sha256']:
            raise ValueError('An input changed after it was loaded; restart and run all: ' + name)

    history = base / 'history'
    history.mkdir(exist_ok=True)
    previous_pointer = read_json(history / 'latest.json', {})
    previous = (read_json(history / previous_pointer['run_id'] / 'manifest.json', {})
                if previous_pointer else {})
    previous_outputs = {item['file']: item for item in previous.get('outputs', [])}
    now = datetime.now(timezone.utc)
    run_id = now.strftime('%Y%m%dT%H%M%SZ') + '_' + uuid.uuid4().hex[:8]
    pending = history / ('.pending_' + run_id)
    pending.mkdir()

    archived_sources = []
    versions = history / 'source_versions'
    versions.mkdir(exist_ok=True)
    for item in source_manifest:
        archive = versions / (item['sha256'] + Path(item['filename']).suffix.lower())
        if not archive.exists():
            shutil.copy2(base / 'raw' / item['filename'], archive)
        if digest(archive) != item['sha256']:
            raise ValueError('Archived source integrity check failed: ' + item['filename'])
        archived_sources.append({**item, 'archived_file': str(archive.relative_to(history)).replace('\\', '/')})

    outputs = []
    for folder in ['data', 'audit', 'figures']:
        for path in sorted((prepared / folder).rglob('*')):
            if not path.is_file():
                continue
            relative = path.relative_to(prepared)
            destination = pending / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, destination)
            outputs.append({'file': str(relative).replace('\\', '/'), 'sha256': digest(path),
                            'rows': len(csv_rows(path)) if path.suffix.lower() == '.csv' else None})

    nb = json.loads(notebook_path.read_text(encoding='utf-8'))
    for cell in nb['cells']:
        if cell['cell_type'] == 'code':
            cell['outputs'] = []
            cell['execution_count'] = None
    (pending / 'notebook_source.ipynb').write_text(json.dumps(nb, ensure_ascii=False, indent=1), encoding='utf-8')
    for name in ['tools/run_history.py', 'requirements.txt']:
        if (base / name).is_file():
            shutil.copy2(base / name, pending / Path(name).name)

    current_outputs = {item['file']: item for item in outputs}
    changes = []
    for name in sorted(previous_outputs.keys() | current_outputs.keys()):
        before, after = previous_outputs.get(name), current_outputs.get(name)
        status = ('added' if before is None else 'removed' if after is None else
                  'unchanged' if before['sha256'] == after['sha256'] else 'changed')
        old_rows = before.get('rows') if before else None
        new_rows = after.get('rows') if after else None
        changes.append({'file': name, 'status': status, 'previous_rows': old_rows,
                        'current_rows': new_rows,
                        'row_change': new_rows - old_rows if old_rows is not None and new_rows is not None else None})
    write_csv(pending / 'changes_from_previous.csv', changes,
              ['file', 'status', 'previous_rows', 'current_rows', 'row_change'])

    def count(name):
        return current_outputs.get('data/' + name, {}).get('rows')

    manifest = {
        'run_id': run_id, 'saved_at_utc': now.isoformat(), 'run_kind': run_kind,
        'method_version': method_version, 'run_note': run_note,
        'previous_run_id': previous.get('run_id'), 'join_rules': join_rules,
        'previous_join_rules': previous.get('join_rules'),
        'source_files': archived_sources, 'outputs': outputs,
        'notebook_source_sha256': digest(pending / 'notebook_source.ipynb'),
        'notebook_note': 'Source-only copy of the saved working notebook; EDA tables and plots are saved separately. Save edits before Run All.',
        'validation_checks_passed': len(validations),
        'rows': {'historical_months': count('historical_monthly_comparison.csv'),
                 'latest_positions': count('latest_positions.csv'),
                 'retained_snapshots': count('snapshot_history.csv'),
                 'fred_prices': count('fred_monthly_history.csv'),
                 'operations_fuel_records': count('operations_fuel_records.csv')},
        'changed_outputs': sum(row['status'] != 'unchanged' for row in changes),
    }
    atomic_json(pending / 'manifest.json', manifest)
    (pending / 'READ_ME.txt').write_text(
        'PREPARATION AND EDA HISTORY\n\n'
        + 'Run: ' + run_id + '\nSaved time is UTC.\n'
        + 'Kind: ' + run_kind + '\nMethod: ' + method_version + '\nNote: ' + run_note + '\n\n'
        + 'data/, audit/ and figures/ preserve the outputs for this run.\n'
        + 'changes_from_previous.csv compares output contents and row counts.\n'
        + 'manifest.json records input versions, join rules, checks and counts.\n'
        + 'Original Excel versions are retained once in ../source_versions/;\n'
        + 'the manifest maps each original filename to its archived copy.\n'
        + 'notebook_source.ipynb preserves saved source cells, without old outputs.\n'
        + 'Do not edit this history copy. Work in the main project notebook.\n', encoding='utf-8')
    completed = history / run_id
    pending.rename(completed)

    if publish:
        for item in outputs:
            relative = Path(item['file'])
            destination = base / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(completed / relative, destination)
        # Only remove obsolete files that were previously generated and still
        # have their recorded content. Never remove untracked/user-edited files.
        for name in previous_outputs.keys() - current_outputs.keys():
            old_path = base / name
            if old_path.is_file() and digest(old_path) == previous_outputs[name]['sha256']:
                old_path.unlink()
    atomic_json(history / 'latest.json', {'run_id': run_id, 'method_version': method_version})
    records = []
    for path in sorted(history.glob('*/manifest.json')):
        entry = read_json(path)
        records.append({'run_id': entry['run_id'], 'saved_at_utc': entry['saved_at_utc'],
                        'run_kind': entry['run_kind'], 'method_version': entry['method_version'],
                        'run_note': entry['run_note'], 'inputs': len(entry['source_files']),
                        **entry['rows'], 'checks_passed': entry['validation_checks_passed'],
                        'changed_outputs': entry['changed_outputs']})
    records.sort(key=lambda item: item['saved_at_utc'])
    write_csv(history / 'index.csv', records, list(records[-1]))
    return manifest, changes
