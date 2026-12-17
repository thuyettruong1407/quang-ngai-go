# Provincial offline maps — approved scope and survey

> Cancelled: the user subsequently requested removal of offline maps. This document is historical research only; do not implement this proposal.

Date: 2026-12-17

## Approved requirements

- Cover the entire current Quang Ngai province, including former Kon Tum and Ly Son, using a verified contemporary administrative polygon.
- Self-host OSM-derived maps, with roads, labels, pan/zoom and existing saved places/check-ins.
- Partition into regional packages; Premium users automatically download all required regions.
- Check versions every 300,000 ms while the application is active and online, not only on the offline page. Do not redownload unchanged packages.
- Stop on logout, expiry or locked membership. Preserve existing user data and the last complete package on failures.
- Measure actual province-wide package size before enabling automatic downloads. Report insufficient storage, incomplete downloads and last successful update honestly.
- Keep the existing online Mapbox implementation. MapLibre GL and PMTiles are proposed additions for offline rendering, not installed yet.

## Survey results

- Existing offline packages contain catalogue and user data only; OfflineMap renders an SVG schematic.
- Existing modifications in OfflineHub.tsx and OfflineMap.tsx must be preserved.
- D: has approximately 39.9 GB free. Java 21 is available. Docker CLI exists but its daemon is not running.
- PMTiles, Osmium and Tilemaker are not installed.
- Geofabrik Vietnam source reports approximately 320 MB PBF or 671 MB Shortbread MBTiles. Neither is an estimate of the final provincial package.
- Protomaps distributes OSM-derived regional-extractable basemaps, with zoom levels 0–15. CLI regional extraction can avoid downloading a full planet archive.
- PMTiles archives are immutable: changed regional archives must be replaced, not patched in place.
- Overpass queries for the administrative boundary returned HTTP 406 for both POST and GET. No provincial polygon has been validated, no map archive generated and no final size measured.

## Implementation sequence and acceptance criteria

1. Obtain the current administrative polygon from a traceable source. Record source/date, validate Polygon/MultiPolygon geometry and confirm coverage of former Kon Tum and Ly Son; do not substitute tourist catalogue bounds.
2. Pin a published basemap build and compatible style version. Use the official Windows PMTiles CLI, verify its provenance, extract regional packages using the verified polygon, and run `pmtiles verify` on each output.
3. Record actual bytes, SHA-256, zoom range, coverage and version for every package. Include local fonts/icons/style in the total. Review storage headroom for both old and replacement packages.
4. Implement a validated package manifest and transactional download promotion with cancellation, account isolation, concurrency protection and storage checks. Reject invalid responses, corrupt hashes and unsupported versions.
5. Integrate offline rendering and accessible responsive controls. Cache every rendering dependency locally and retain visible OSM attribution. Never label partially downloaded coverage fully ready.
6. Centralize the Premium scheduler at application scope; recheck membership at execution, handle reconnect/foreground events, and protect locally edited itineraries and pending check-ins.
7. Test unchanged-version no-op, interrupted downloads, quota errors, expiry/logout/account switching, duplicate tabs and actual disconnected rendering. Run project lint and production build, then review only intended diffs.

## Sources

- https://download.geofabrik.de/asia/vietnam.html
- https://docs.protomaps.com/basemaps/downloads
- https://docs.protomaps.com/pmtiles/cli
- https://docs.protomaps.com/pmtiles/
- https://operations.osmfoundation.org/policies/tiles/ (public tile server prohibits offline prefetch)
- https://docs.mapbox.com/help/dive-deeper/mobile-offline/ (documented offline SDK workflow is Android/iOS)

## Current status

Survey only. Product code is unchanged. Boundary verification is the first unresolved dependency; no claim of a generated or offline-ready map is made.