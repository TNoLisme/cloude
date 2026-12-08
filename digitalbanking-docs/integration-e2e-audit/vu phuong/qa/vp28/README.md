# VP-28 — Packaged Java dependency audit

Run `python3.12 scan-runtime.py APP.jar OUTPUT` after bootJar. Uses the local Gradle cache only to identify Maven coordinates: each packaged JAR SHA256 must match, or verified Boot tools manifest gives its explicit coordinate. Unmapped/ambiguous entries stop the scan; never silently skip libraries. Queries OSV's primary API for exact Maven versions, saves full native JSON and unique IDs; findings require patch/triage, not automatic ignore. No credential or application data is sent. Scope is packaged Java runtime, not host JDK/OS/image, test/build graph, frontend or cloud/AI. Keep baseline failures and final version/JAR hash. A zero-advisory result is a point-in-time check, not a claim that vulnerabilities cannot exist.


Current backend policy is DEC-GOLIVE-008 (Boot4.1.3/BOM, Springdoc3.1.1, BC1.87); native audit02 maps127libs with0 advisory. Re-run against the final JAR after every source/build-input change. No raw count is an exploitability conclusion. Do not alter earlier audit outputs or report unscanned dependencies as clean.
