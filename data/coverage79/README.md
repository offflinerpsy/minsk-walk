# Minsk coverage index · 2026-12-26

**Map data © OpenStreetMap contributors.** The derived geographic database is available under the [Open Data Commons Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/); [OSM provenance and attribution](https://www.openstreetmap.org/copyright). Geometry, memberships, quantization, clipped lengths and normalized search keys are derivatives; this is not an official cadastral or open-access certificate. MIT covers project software, not this third-party database or the original visit photographs.

Source: [2026-12-26 Belarus PBF](https://download.geofabrik.de/europe/belarus/belarus-261226.osm.pbf). [Full method, external sources, evidence, limitations and offline reproduction](../../docs/coverage79/README.md).

Each part is a JSON string containing base64 of deterministic gzip-compressed UTF-8 JSON rows. Manifest entries are `[filename, uncompressedBytes, gzipBytes, SHA256ofUncompressedJSON]`. Row positions:

1. Stable ID (OSM node/way/relation, or separate `visit:` namespace).
2. Kind index: named street, foot segment, crossing, square/garden, park, landmark.
3. District-membership bit mask (district order from manifest).
4. Longitude and latitude quantized separately as `round((lon−27.35)×100000)` and `round((lat−53.77)×100000)`.
5. Three unchanged source name fields (`name`, `name:ru`, `name:be`).
6. Alternate/old names, then raw restricted-access tag if present, then the heritage reference if present.
7. Arrays of simplified feature geometry; empty where the card is a point. Coordinates use the same quantization.

For direct decoding, the zero-based layout is `[id,kind,mask,x,y,name,ru,be,alternates,restriction,heritage,paths]`. OSM data localizes the feature but does not enable a walk or publish a visit. Status proofs are documented separately.
