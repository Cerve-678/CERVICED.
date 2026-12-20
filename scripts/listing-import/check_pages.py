"""Reads the Acuity page of each provider the plan calls new, or could put back
on: is the account live, where is it, what money does it use, can anything be
booked. Carries on where it stopped.

    python3 -I check_pages.py <plan.json> <pages.jsonl>
"""
import concurrent.futures
import importlib.util
import json
import os
import re
import sys
import threading
import time
import urllib.error

WORKERS = 3
DELAY = 1.2  # seconds each worker waits between pages
ACUITY = re.compile(r'^https?://([^/]+\.)?(as\.me|acuityscheduling\.com|squarespacescheduling\.com)([/?]|$)', re.I)
TRAINING = re.compile(r'\b(training|course|masterclass|mentor\w*|academy)\b', re.I)


def reader():
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../listing-menus/scrape.py')
    spec = importlib.util.spec_from_file_location('scrape', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def read(scrape, item):
    page = {'row': item['row'], 'name': item['name'], 'url': item['link']}
    try:
        _, page['final'], html = scrape.fetch(item['link'])
        start = re.search(r'var BUSINESS = ', html)
        if not start:
            return {**page, 'problem': 'no Acuity data on page'}
        business, _ = scrape.DEC.raw_decode(html, start.end())
        services, shown = scrape.parse_acuity(html)
        return {
            **page, 'page_name': shown.get('name'), 'expired': bool(business.get('isExpired')),
            'currency': business.get('currencyAbbreviation'), 'timezone': business.get('timezone'),
            'country': business.get('country'), 'services': len(services),
            'training': sum(bool(TRAINING.search('%s %s' % (s['name'], s['category']))) for s in services),
        }
    except urllib.error.HTTPError as error:
        return {**page, 'problem': 'HTTP %d' % error.code}
    except Exception as error:  # one bad page must not stop the rest
        return {**page, 'problem': type(error).__name__}


def main(plan_file, out):
    with open(plan_file, encoding='utf-8') as f:
        wanted = [i for i in json.load(f) if i['action'] in ('new', 'could_go_back_on') and ACUITY.match(i['link'] or '')]
    done = set()
    if os.path.exists(out):
        with open(out, encoding='utf-8') as f:
            done = {json.loads(line)['row'] for line in f}
    todo = [i for i in wanted if i['row'] not in done]
    print('%d pages, %d already read' % (len(todo), len(wanted) - len(todo)), flush=True)
    scrape, lock = reader(), threading.Lock()

    with open(out, 'a', encoding='utf-8') as f, concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
        def work(item):
            line = json.dumps(read(scrape, item), ensure_ascii=False) + '\n'
            with lock:
                f.write(line)
                f.flush()
            time.sleep(DELAY)
        list(pool.map(work, todo))
    print('finished', flush=True)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
