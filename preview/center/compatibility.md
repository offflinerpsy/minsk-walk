# 24 принятые версии: совместимость

Четыре подключены; для остальных это карта рисков, не заявление об интеграционном тесте. №16 и №17 не приняты. Источники SHA: карточки [71](https://github.com/offflinerpsy/minsk-walk/issues/71), 83–86 в offflinerpsy/minsk-walk.

|Задача|PR / фиксированный HEAD|Группа|Проверка перед подключением|
|---|---|---|---|
|37|[a1076df6c5c908e399980e28dd25284dd04d3998](https://github.com/offflinerpsy/minsk-walk/pull/38/commits/a1076df6c5c908e399980e28dd25284dd04d3998)|№83 · не включена|Both the main and extension register the town hall; replace base geometry once.|
|39|[2b30b3c283233c2d8f3a53043ec423b1b969b8b9](https://github.com/offflinerpsy/minsk-walk/pull/40/commits/2b30b3c283233c2d8f3a53043ec423b1b969b8b9)|№83 · не включена|Unify the column plinth collision plane with the sloped pavement.|
|25|[eb14bf28d53330ee2a43dcc7ea296451895c0e61](https://github.com/offflinerpsy/minsk-walk/pull/31/commits/eb14bf28d53330ee2a43dcc7ea296451895c0e61)|№83 · не включена|West terrace elevation and river silhouette depend on shared urban terrain.|
|28|[fca3972e58ea50ef83872bd61b4a68e6aa2cbe69](https://github.com/offflinerpsy/minsk-walk/pull/34/commits/fca3972e58ea50ef83872bd61b4a68e6aa2cbe69)|№83 · не включена|Cathedral approach needs both street edges and square joins checked.|
|41|[6f9429a620d1f908ccf823dc53c2d8d6936d7e00](https://github.com/offflinerpsy/minsk-walk/pull/42/commits/6f9429a620d1f908ccf823dc53c2d8d6936d7e00)|№83 · не включена|Herzen approach and market roofs share the adjoining block and markers.|
|29|[723b4b6b3ec61b7139e38c5f4f0a18de9f013cdf](https://github.com/offflinerpsy/minsk-walk/pull/36/commits/723b4b6b3ec61b7139e38c5f4f0a18de9f013cdf)|№83 · не включена|Courtyard branch requires verified public street connection and return.|
|44|[f9a449c00eae41b2345a5884be20865805b73861](https://github.com/offflinerpsy/minsk-walk/pull/46/commits/f9a449c00eae41b2345a5884be20865805b73861)|№84 · не включена|Two unequal thresholds on Muzicalny #3 require distinct floor regions.|
|47|[6c568e6574c8ee559ed7d9925dbeae4f236feef4](https://github.com/offflinerpsy/minsk-walk/pull/49/commits/6c568e6574c8ee559ed7d9925dbeae4f236feef4)|№84 · не включена|Canopy uprights require local collision without blocking #2/5 door.|
|48|[877c411d583de332b7b56bd5503cba46cd006381](https://github.com/offflinerpsy/minsk-walk/pull/50/commits/877c411d583de332b7b56bd5503cba46cd006381)|№84 · не включена|Arched bridge #258255181 requires preserving deck/rail pairing, not park footbridge.|
|26|[ae4003c9d5fea77b67b003b17966cf2fb5f50763](https://github.com/offflinerpsy/minsk-walk/pull/32/commits/ae4003c9d5fea77b67b003b17966cf2fb5f50763)|№84 · не включена|Join the mapped Trinity streets; do not infer cross-courtyard access.|
|43|[861784abacbc14c4e946fd516486fbffba287308](https://github.com/offflinerpsy/minsk-walk/pull/45/commits/861784abacbc14c4e946fd516486fbffba287308)|№84 · не включена|Museum and #9A balcony collide with generic neighbouring façades if both loaded.|
|27|[a892ca8a581f1906c525469ff4399ef94700d020](https://github.com/offflinerpsy/minsk-walk/pull/33/commits/a892ca8a581f1906c525469ff4399ef94700d020)|№84 · не включена|Island visit and bridge route must agree on actual bridge-end station.|
|8|[664a94bffb6516034c2fccc5a0b7bd0c48c00cfe](https://github.com/offflinerpsy/minsk-walk/pull/65/commits/664a94bffb6516034c2fccc5a0b7bd0c48c00cfe)|№85 · не включена|MAZ boarding animation must share the station clock and pedestrian origin.|
|51|[54f53d3efc831ccd3f4ba89e38eb12b42c5f8427](https://github.com/offflinerpsy/minsk-walk/pull/53/commits/54f53d3efc831ccd3f4ba89e38eb12b42c5f8427)|№85 · не включена|17 dome obstacles and basin perimeter must survive common collision indexing.|
|52|[1324394170651d68a4ff3d0ac88ad339c23d6393](https://github.com/offflinerpsy/minsk-walk/pull/54/commits/1324394170651d68a4ff3d0ac88ad339c23d6393)|№85 · не включена|Main post-office manual model overlaps base postOffice registration.|
|55|[47fcda9f443eec9e5318594aae4f01b4e1c14f9c](https://github.com/offflinerpsy/minsk-walk/pull/56/commits/47fcda9f443eec9e5318594aae4f01b4e1c14f9c)|№85 · не включена|The Lenina Street stone belt requires both overhang collisions.|
|9|[2ae23cf9914f35428341ff453c0f3ad5879f58fe](https://github.com/offflinerpsy/minsk-walk/pull/66/commits/2ae23cf9914f35428341ff453c0f3ad5879f58fe)|№86 · не включена|Dynamic pedestrian steps and phase timing cannot be replaced by ordinary terrain.|
|57|[e0b562eb2740662df39db54f9ff39ba5fe5bd6aa](https://github.com/offflinerpsy/minsk-walk/pull/58/commits/e0b562eb2740662df39db54f9ff39ba5fe5bd6aa)|№86 · не включена|Kilometre-zero marker ground contact must survive square terrain replacement.|
|10|[6ecef31ea1b589b2f779044bfb2e2f748b0781d0](https://github.com/offflinerpsy/minsk-walk/pull/59/commits/6ecef31ea1b589b2f779044bfb2e2f748b0781d0)|№86 · не включена|Arcade example is standalone; avoid duplicate prospect model and step surfaces.|
|30|[6b72915de244f3f21cd7133e5390c5d6b565ccc8](https://github.com/offflinerpsy/minsk-walk/pull/35/commits/6b72915de244f3f21cd7133e5390c5d6b565ccc8)|№86 · не включена|Victory Square external reference stays link-only; offline locator must remain.|
|18|[87a84d76de1828803ccf72d7cb968cc0f599a623](https://github.com/offflinerpsy/minsk-walk/pull/64/commits/87a84d76de1828803ccf72d7cb968cc0f599a623)|№71 · в сборке|Circus floor + arena model|
|60|[b22a3bf4dcfdc7479cac894cad4444cf83e7a851](https://github.com/offflinerpsy/minsk-walk/pull/69/commits/b22a3bf4dcfdc7479cac894cad4444cf83e7a851)|№71 · в сборке|Animated fountain and rim collision|
|61|[04eb8b5851f10168a2bec1c04fad72c9582b1ad3](https://github.com/offflinerpsy/minsk-walk/pull/68/commits/04eb8b5851f10168a2bec1c04fad72c9582b1ad3)|№71 · в сборке|Portal, steps, theatre and traffic phase|
|62|[2c868a1bd1acddb7e333eb34a6af1ec2b26d688d](https://github.com/offflinerpsy/minsk-walk/pull/70/commits/2c868a1bd1acddb7e333eb34a6af1ec2b26d688d)|№71 · в сборке|Gate replacements and OSM bridge 167533238|
