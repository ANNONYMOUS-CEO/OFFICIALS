# Browser tests

These drive the built site with Playwright and a mocked API (no real server needed).

    pip install playwright && playwright install chromium
    NEXT_PUBLIC_API_URL=http://localhost:8000 npm run build
    npx next start -p 3100 &
    for t in tests/*.py; do python3 $t; done

Each file prints PASS or FAIL lines and exits non-zero on the first failure.
