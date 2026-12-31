# Changelog

## [1.10.4](https://github.com/gr8monk3ys/remedi/compare/v1.10.3...v1.10.4) (2026-12-31)


### Bug Fixes

* 404 for unknown paths, and safer health and pricing claims ([#270](https://github.com/gr8monk3ys/remedi/issues/270)) ([0660c92](https://github.com/gr8monk3ys/remedi/commit/0660c9257da5817861d20316b06a90f5815f80a7))

## [1.10.3](https://github.com/gr8monk3ys/remedi/compare/v1.10.2...v1.10.3) (2026-12-29)


### Bug Fixes

* **billing:** billing terms, monthly-first pricing and a plans line on the homepage ([#262](https://github.com/gr8monk3ys/remedi/issues/262)) ([cd04fa4](https://github.com/gr8monk3ys/remedi/commit/cd04fa42408f468fc24a111b1875ded73b6748e8))
* **billing:** state billing terms and real prices before anyone pays ([cd04fa4](https://github.com/gr8monk3ys/remedi/commit/cd04fa42408f468fc24a111b1875ded73b6748e8))
* honest search, interaction and remedy copy; renewal terms beside the plans ([57e584d](https://github.com/gr8monk3ys/remedi/commit/57e584d60e661387a924b3f15399eba3a273f9e8))
* **search:** warn when a remedy has the same effect as the medication ([#263](https://github.com/gr8monk3ys/remedi/issues/263)) ([11231a1](https://github.com/gr8monk3ys/remedi/commit/11231a190da88dbe95c216de7f08b49df9077b5e))
* walk fixes for usage race, zero limits, banner layer, limit message, journal gate ([#264](https://github.com/gr8monk3ys/remedi/issues/264)) ([9be96af](https://github.com/gr8monk3ys/remedi/commit/9be96afba18919e2cb569c2dd46eecd27c72dafc))

## [1.10.2](https://github.com/gr8monk3ys/remedi/compare/v1.10.1...v1.10.2) (2026-12-26)


### Bug Fixes

* stop telling visitors a team was notified ([#260](https://github.com/gr8monk3ys/remedi/issues/260)) ([25af5f4](https://github.com/gr8monk3ys/remedi/commit/25af5f4bc3e98e682823385ee28fec3cb773288b))

## [1.10.1](https://github.com/gr8monk3ys/remedi/compare/v1.10.0...v1.10.1) (2026-12-26)


### Bug Fixes

* **ai:** replace the shut-down OpenAI models ([#242](https://github.com/gr8monk3ys/remedi/issues/242)) ([f9b9e94](https://github.com/gr8monk3ys/remedi/commit/f9b9e94d1c46879d289de3f591ab1f6af1d8bd97))
* let people on the free trial buy Premium ([#255](https://github.com/gr8monk3ys/remedi/issues/255)) ([0bb26f6](https://github.com/gr8monk3ys/remedi/commit/0bb26f68be20f58f5c645db2c14c0c7d31782e05))
* let people remove a favorite from search and remedy pages ([#257](https://github.com/gr8monk3ys/remedi/issues/257)) ([9ecf657](https://github.com/gr8monk3ys/remedi/commit/9ecf6570559760b2d94c5b67a5f94cf8736069a3))
* offer visitors the free trial and sign-up on pricing ([#256](https://github.com/gr8monk3ys/remedi/issues/256)) ([0630624](https://github.com/gr8monk3ys/remedi/commit/0630624404a90f6789fbb619b742dfbd98bd4d42))
* offer visitors without an account the trial and sign-up on pricing ([0630624](https://github.com/gr8monk3ys/remedi/commit/0630624404a90f6789fbb619b742dfbd98bd4d42))
* purchase test runs on macOS; sign-in says Remedi ([#253](https://github.com/gr8monk3ys/remedi/issues/253)) ([39fc65e](https://github.com/gr8monk3ys/remedi/commit/39fc65ee515299b7beb6fd6b33b81f0783edbffa))
* stop saying no interactions were found for names we did not recognise ([#254](https://github.com/gr8monk3ys/remedi/issues/254)) ([b0ee513](https://github.com/gr8monk3ys/remedi/commit/b0ee513495a7c59f7a70328cb48a9f06c2b1d990))

## [1.10.0](https://github.com/gr8monk3ys/remedi/compare/v1.9.1...v1.10.0) (2026-12-23)


### Features

* **design:** redesign Remedi as a pharmacy counter ([#238](https://github.com/gr8monk3ys/remedi/issues/238)) ([6673db0](https://github.com/gr8monk3ys/remedi/commit/6673db0e857260814e4282d3dc46a60287e70d8e))
* founder note and Customers sheet row on a first paid subscription, landed on top of [#233](https://github.com/gr8monk3ys/remedi/issues/233) ([#234](https://github.com/gr8monk3ys/remedi/issues/234), [#235](https://github.com/gr8monk3ys/remedi/issues/235)) ([180d9ff](https://github.com/gr8monk3ys/remedi/commit/180d9ffdb0629f8b5beeb7759f915c9e9bd2f006))
* re-record the homepage demo on the pharmacy-counter design ([#241](https://github.com/gr8monk3ys/remedi/issues/241)) ([1e97e54](https://github.com/gr8monk3ys/remedi/commit/1e97e546c5fe5637b2244818c9a14f96abad3c15))


### Bug Fixes

* **deploy:** build a redeploy of the commit already deployed ([#237](https://github.com/gr8monk3ys/remedi/issues/237)) ([8b2871b](https://github.com/gr8monk3ys/remedi/commit/8b2871b855657b4019380adee2643faa0d296321))

## [1.9.1](https://github.com/gr8monk3ys/remedi/compare/v1.9.0...v1.9.1) (2026-12-16)


### Bug Fixes

* **search:** finish history and analytics writes before the function freezes ([#229](https://github.com/gr8monk3ys/remedi/issues/229)) ([57c5e66](https://github.com/gr8monk3ys/remedi/commit/57c5e660f99692e3234bfee8b0ef28bf6a2f65e6))

## [1.9.0](https://github.com/gr8monk3ys/remedi/compare/v1.8.0...v1.9.0) (2026-12-14)


### Features

* a narrated demo of every Remedi feature, and the fixes it needed ([#228](https://github.com/gr8monk3ys/remedi/issues/228)) ([f544a7b](https://github.com/gr8monk3ys/remedi/commit/f544a7bd182d809c170d851f658120b7e97b557f))

## [1.8.0](https://github.com/gr8monk3ys/remedi/compare/v1.7.0...v1.8.0) (2026-12-13)


### Features

* **checkout:** let customers enter a promotion code ([#226](https://github.com/gr8monk3ys/remedi/issues/226)) ([6acf420](https://github.com/gr8monk3ys/remedi/commit/6acf42071f7a567cf87b7c903fe63a4e73333332))

## [1.7.0](https://github.com/gr8monk3ys/remedi/compare/v1.6.0...v1.7.0) (2026-12-11)


### Features

* **home:** add the narrated product demo video to the homepage ([#222](https://github.com/gr8monk3ys/remedi/issues/222)) ([5d7bbd9](https://github.com/gr8monk3ys/remedi/commit/5d7bbd98f96cec7b489cdbac7628d3b8221706be))
* **home:** propose a dispensing-label identity for the home page ([#225](https://github.com/gr8monk3ys/remedi/issues/225)) ([60b301f](https://github.com/gr8monk3ys/remedi/commit/60b301f7548721d22a59e783f8f90bad6eb45a9b))


### Bug Fixes

* count every visitor with Vercel Web Analytics, without waiting for consent ([#220](https://github.com/gr8monk3ys/remedi/issues/220)) ([1ee2ea1](https://github.com/gr8monk3ys/remedi/commit/1ee2ea19961b07c1368884e4d9ac2b1e4451a586))
* one first-visit layer at a time, and send contact mail to the owner's Gmail ([#221](https://github.com/gr8monk3ys/remedi/issues/221)) ([e68f926](https://github.com/gr8monk3ys/remedi/commit/e68f9267086ef8c50a4ab17d41ea963ad824d8ab))

## [1.6.0](https://github.com/gr8monk3ys/remedi/compare/v1.5.3...v1.6.0) (2026-12-10)


### Features

* mount Vercel Web Analytics behind cookie consent ([#214](https://github.com/gr8monk3ys/remedi/issues/214)) ([e785bd8](https://github.com/gr8monk3ys/remedi/commit/e785bd8f8a43fe875af7304bd16da9ed90ff64a2))


### Bug Fixes

* **billing:** record portal cancellations scheduled via cancel_at ([#216](https://github.com/gr8monk3ys/remedi/issues/216)) ([1a2b6d4](https://github.com/gr8monk3ys/remedi/commit/1a2b6d43c2fbd289c3d1d47fdf1b69a10986f0a3))
* **pricing:** make trial and refund copy match what the code does ([#217](https://github.com/gr8monk3ys/remedi/issues/217)) ([3c2675b](https://github.com/gr8monk3ys/remedi/commit/3c2675b8e0899533467bb8339de6283d43a7ae94))
* **security:** bump @sentry/nextjs past GHSA-mchm-gjx6-7h55 ([#219](https://github.com/gr8monk3ys/remedi/issues/219)) ([09f72b8](https://github.com/gr8monk3ys/remedi/commit/09f72b81935bca7d844e1906512850c6b07f311a))

## [1.5.3](https://github.com/gr8monk3ys/remedi/compare/v1.5.2...v1.5.3) (2026-12-08)


### Bug Fixes

* **seed:** restore Astragalus decoction dose to 9-30 g dried root per day ([#208](https://github.com/gr8monk3ys/remedi/issues/208)) ([211604c](https://github.com/gr8monk3ys/remedi/commit/211604cb2d6da92a37faf8be52761cd4b4c6b869))

## [1.5.2](https://github.com/gr8monk3ys/remedi/compare/v1.5.1...v1.5.2) (2026-12-03)


### Bug Fixes

* **db:** name sslmode=verify-full for pg instead of require ([9afb06b](https://github.com/gr8monk3ys/remedi/commit/9afb06b34d0ab1be124bcbbf1567fc879d0cb91d))
* **db:** pin sslmode=verify-full for the pg client ([#203](https://github.com/gr8monk3ys/remedi/issues/203)) ([9afb06b](https://github.com/gr8monk3ys/remedi/commit/9afb06b34d0ab1be124bcbbf1567fc879d0cb91d))
* **seed:** merge the 16 duplicate remedies; lint scripts, e2e and seed ([#207](https://github.com/gr8monk3ys/remedi/issues/207)) ([b1d314d](https://github.com/gr8monk3ys/remedi/commit/b1d314d8a37e01b1833b4aa57778e5566b637ae4))
* **seed:** name the surviving entry for remedies curated twice ([#206](https://github.com/gr8monk3ys/remedi/issues/206)) ([d9b14b9](https://github.com/gr8monk3ys/remedi/commit/d9b14b92bff0fe486e5404c8931001330287b305))

## [1.5.1](https://github.com/gr8monk3ys/remedi/compare/v1.5.0...v1.5.1) (2026-11-25)


### Performance Improvements

* **sentry:** load the browser SDK when idle, not on first load ([#192](https://github.com/gr8monk3ys/remedi/issues/192)) ([e5ad7d5](https://github.com/gr8monk3ys/remedi/commit/e5ad7d5978917570c70b5ae44eb6b0fc2d119d83))

## [1.5.0](https://github.com/gr8monk3ys/remedi/compare/v1.4.0...v1.5.0) (2026-11-10)


### Features

* route Stripe webhook database access through lib/db ([#179](https://github.com/gr8monk3ys/remedi/issues/179)) ([29e42e6](https://github.com/gr8monk3ys/remedi/commit/29e42e6af7d4e0544ce254a6f67559600cf814e3))
* **search:** enforce the daily search allowance that already existed in the plans ([#143](https://github.com/gr8monk3ys/remedi/issues/143)) ([d7b1c40](https://github.com/gr8monk3ys/remedi/commit/d7b1c407f6fb1734ef65bc0d7124750530897faa))


### Bug Fixes

* **copy:** present remedies as information, never as alternatives to prescriptions ([#184](https://github.com/gr8monk3ys/remedi/issues/184)) ([7794c9a](https://github.com/gr8monk3ys/remedi/commit/7794c9a638f382595f2cd34c80c09d47e8597a9e))
* Vercel agent-skills audit (react-best-practices + web-design-guidelines) ([#175](https://github.com/gr8monk3ys/remedi/issues/175)) ([82d4159](https://github.com/gr8monk3ys/remedi/commit/82d415970d138b1016cf68e69197eeb8da85093a))

## [1.4.0](https://github.com/gr8monk3ys/remedi/compare/v1.3.0...v1.4.0) (2026-10-13)


### Features

* **design:** DESIGN.md and detector fixes ([#161](https://github.com/gr8monk3ys/remedi/issues/161)) ([0d43051](https://github.com/gr8monk3ys/remedi/commit/0d43051a83f9b5836bba0913b55ccde86a067ce9))


### Bug Fixes

* **a11y:** make Alert titles level-aware and fix /pricing CTA contrast ([#172](https://github.com/gr8monk3ys/remedi/issues/172)) ([1c161e6](https://github.com/gr8monk3ys/remedi/commit/1c161e62f3fa751ad96ba47c697c9b6bfa04938f))
* **ci:** set GH_REPO so the uptime incident issue gets opened ([#176](https://github.com/gr8monk3ys/remedi/issues/176)) ([676c4b2](https://github.com/gr8monk3ys/remedi/commit/676c4b241da580932fbbd50d5ad5b1d11b950c2f))
* **ci:** set GH_REPO so uptime incident step can reach the repo ([676c4b2](https://github.com/gr8monk3ys/remedi/commit/676c4b241da580932fbbd50d5ad5b1d11b950c2f))
* **proxy:** let metadata routes through unauthenticated and allow blob workers ([#165](https://github.com/gr8monk3ys/remedi/issues/165)) ([d1889ad](https://github.com/gr8monk3ys/remedi/commit/d1889ade2fe6acb914b56d70f2aa7b8af1cb1cdc))
* **search:** stop anonymous visitors requesting search history they cannot read ([#160](https://github.com/gr8monk3ys/remedi/issues/160)) ([90e3728](https://github.com/gr8monk3ys/remedi/commit/90e372819ef2e0295419cea6779b9bcee1e6f55a))
* **sentry:** report only from deployed Vercel environments ([#174](https://github.com/gr8monk3ys/remedi/issues/174)) ([d890359](https://github.com/gr8monk3ys/remedi/commit/d89035906a7744e81faea24a1881b1365ce74e66))
* **seo:** give every page its own canonical URL instead of the homepage ([#173](https://github.com/gr8monk3ys/remedi/issues/173)) ([d26d871](https://github.com/gr8monk3ys/remedi/commit/d26d8719721d691a12a534b57830822e2e84ea4e))


### Performance Improvements

* **home:** inline the stylesheet so first paint stops waiting on it ([#169](https://github.com/gr8monk3ys/remedi/issues/169)) ([882f594](https://github.com/gr8monk3ys/remedi/commit/882f59403cd58ecaaefa88cb1fe5356ffa3d052b))
* **home:** paint the hero at first render, fix layout shift and trim JavaScript ([#163](https://github.com/gr8monk3ys/remedi/issues/163)) ([f910c7a](https://github.com/gr8monk3ys/remedi/commit/f910c7ae2a629a1d1038b6196cb33b0b9d767aa6))
* **sentry:** drop unused SDK code from the initial bundle ([#164](https://github.com/gr8monk3ys/remedi/issues/164)) ([2e5bb69](https://github.com/gr8monk3ys/remedi/commit/2e5bb69975a41e1ac463b8eb0caf95302dd128d0))

## [1.3.0](https://github.com/gr8monk3ys/remedi/compare/v1.2.3...v1.3.0) (2026-09-12)

### Features

- **billing:** reconcile subscriptions against Stripe on a schedule ([#136](https://github.com/gr8monk3ys/remedi/issues/136)) ([6c6ba9a](https://github.com/gr8monk3ys/remedi/commit/6c6ba9af1478d8fa69545041d393ed57573cf5ac))
- **ops:** poll production, and open an issue when it stops answering ([#158](https://github.com/gr8monk3ys/remedi/issues/158)) ([3943c38](https://github.com/gr8monk3ys/remedi/commit/3943c386abe9caff5308406d3326af9fce68c4fc))

### Bug Fixes

- **ai:** consult the recorded forbidden pairs on the AI path too ([#124](https://github.com/gr8monk3ys/remedi/issues/124)) ([747b0f2](https://github.com/gr8monk3ys/remedi/commit/747b0f282081ce1e638bc52f0c5e0475b3615eda))
- **ai:** let AI results carry the label the policy already certified ([#150](https://github.com/gr8monk3ys/remedi/issues/150)) ([ff3dc3c](https://github.com/gr8monk3ys/remedi/commit/ff3dc3c9c0e7b4fe0d5b560b195f8c252462e2f7))
- **ai:** report an unconfigured AI search honestly, and stop latching it off ([#153](https://github.com/gr8monk3ys/remedi/issues/153)) ([802d423](https://github.com/gr8monk3ys/remedi/commit/802d423ce6d22b0bc3faa85bcea1c17d60e6bc45))
- **ai:** stop the AI subsystem reporting an outage as an answer ([#128](https://github.com/gr8monk3ys/remedi/issues/128)) ([7f2f9e0](https://github.com/gr8monk3ys/remedi/commit/7f2f9e027e604b58f1bb1328072df435f147a264))
- **api:** rate-limit the three endpoints an anonymous caller can reach ([#127](https://github.com/gr8monk3ys/remedi/issues/127)) ([eaf1f74](https://github.com/gr8monk3ys/remedi/commit/eaf1f74d15dc8349c8b2981d87c739e39b1d9e3c))
- **auth:** allow the Clerk domain this deployment actually uses ([#137](https://github.com/gr8monk3ys/remedi/issues/137)) ([d407337](https://github.com/gr8monk3ys/remedi/commit/d407337e0642afe704f405a6ca3383501f2aa451))
- **billing:** an outage is not a denial of entitlement ([#152](https://github.com/gr8monk3ys/remedi/issues/152)) ([871fcf7](https://github.com/gr8monk3ys/remedi/commit/871fcf7874a9004ab9b64d42e60b4b75f8370928))
- **billing:** cancel the Stripe subscription when an account is erased ([#151](https://github.com/gr8monk3ys/remedi/issues/151)) ([5428424](https://github.com/gr8monk3ys/remedi/commit/5428424c2a39f805889323d7a35d124139d2a015))
- **billing:** derive subscription status from Stripe, and stop trials being free forever ([#133](https://github.com/gr8monk3ys/remedi/issues/133)) ([1480e9f](https://github.com/gr8monk3ys/remedi/commit/1480e9fed0e9bb2795c1d3f9503cbf65b91a2390))
- **billing:** stop asserting a subscription is active from a query parameter ([#154](https://github.com/gr8monk3ys/remedi/issues/154)) ([5c07ba4](https://github.com/gr8monk3ys/remedi/commit/5c07ba4051a30509194bc871d6a3797aa0b0d0e4))
- **compare:** keep the claim-limiting label, and stop calling a score a "match" ([#147](https://github.com/gr8monk3ys/remedi/issues/147)) ([382a220](https://github.com/gr8monk3ys/remedi/commit/382a220dbd65971d4c57c572f29baa70e811b27c))
- **db:** stop every build from migrating whatever database it can reach ([#159](https://github.com/gr8monk3ys/remedi/issues/159)) ([d7c9e3e](https://github.com/gr8monk3ys/remedi/commit/d7c9e3ec82c35ee94824d06c0643c1c9570143ef))
- **interactions:** say an unrecognised severity is unknown, not mild ([#146](https://github.com/gr8monk3ys/remedi/issues/146)) ([eb79cdb](https://github.com/gr8monk3ys/remedi/commit/eb79cdbf2de34c1febb1821d03406b55c38a4702))
- **observability:** let Sentry report, and stop it recording health data ([#156](https://github.com/gr8monk3ys/remedi/issues/156)) ([08d3063](https://github.com/gr8monk3ys/remedi/commit/08d30637739849d979920637cff151a67f3e07cf))
- **observability:** make Sentry actually initialise ([#142](https://github.com/gr8monk3ys/remedi/issues/142)) ([5df46a2](https://github.com/gr8monk3ys/remedi/commit/5df46a2265b7b2a89adb593e904652338a64b3bd))
- **ops:** notice when production stops matching main ([#155](https://github.com/gr8monk3ys/remedi/issues/155)) ([e624dc7](https://github.com/gr8monk3ys/remedi/commit/e624dc75766d734648f869958f39c6ef79faa445))
- **pwa:** serve the web app manifest without auth, and fix two Lighthouse audits ([#135](https://github.com/gr8monk3ys/remedi/issues/135)) ([d351d21](https://github.com/gr8monk3ys/remedi/commit/d351d213e10ee90230143185cada4e5d8cd0e7b0))
- **quota:** make usage limits atomic ([#139](https://github.com/gr8monk3ys/remedi/issues/139)) ([7f53a17](https://github.com/gr8monk3ys/remedi/commit/7f53a17d8283c019bbf77043cef661dc41183117))
- **quota:** make usage limits atomic, and stop a crash on the first request of the day ([7f53a17](https://github.com/gr8monk3ys/remedi/commit/7f53a17d8283c019bbf77043cef661dc41183117))
- **remedy:** a database outage is not a missing page ([#148](https://github.com/gr8monk3ys/remedi/issues/148)) ([ceafe45](https://github.com/gr8monk3ys/remedi/commit/ceafe45e9a56540f71089ef29e3bd1f818f76cce))
- **search:** let an OpenFDA outage state itself instead of returning [] ([#119](https://github.com/gr8monk3ys/remedi/issues/119)) ([9b1fb31](https://github.com/gr8monk3ys/remedi/commit/9b1fb3102691955e57d9e6a12fb5a0fd4606faab))
- **search:** make the empty state unreachable from a refusal or an outage ([#123](https://github.com/gr8monk3ys/remedi/issues/123)) ([ec29170](https://github.com/gr8monk3ys/remedi/commit/ec291709920e82f7cf1885936f34285cb7716725))
- **search:** put the disclaimer where the recommendations are ([#149](https://github.com/gr8monk3ys/remedi/issues/149)) ([da6f3e0](https://github.com/gr8monk3ys/remedi/commit/da6f3e01afefddafa1c2c86e93bfb097180cedb2))
- **security:** make the public-route allowlist precise, and testable ([#134](https://github.com/gr8monk3ys/remedi/issues/134)) ([f86f0b6](https://github.com/gr8monk3ys/remedi/commit/f86f0b6272168b95ad2b282b982b994009e7cb3d))
- **security:** stop Session Replay recording users' health data ([#130](https://github.com/gr8monk3ys/remedi/issues/130)) ([d3a88f6](https://github.com/gr8monk3ys/remedi/commit/d3a88f67d5238bee156457f6b58d79e0ea354a82))

### Performance Improvements

- let the hero be eligible for LCP, and keep the onboarding wizard out of the initial bundle ([04e3a32](https://github.com/gr8monk3ys/remedi/commit/04e3a323d1a17dfc502edc7a7534bd389e67414e))
- let the hero be eligible for LCP, and lazy-load the onboarding wizard ([#140](https://github.com/gr8monk3ys/remedi/issues/140)) ([04e3a32](https://github.com/gr8monk3ys/remedi/commit/04e3a323d1a17dfc502edc7a7534bd389e67414e))

## [1.2.3](https://github.com/gr8monk3ys/remedi/compare/v1.2.2...v1.2.3) (2026-09-07)

### Bug Fixes

- **search:** answer from the record that has mappings, not the first hit ([#117](https://github.com/gr8monk3ys/remedi/issues/117)) ([1567905](https://github.com/gr8monk3ys/remedi/commit/156790536229121a46b1d9b04ae06eb2043ac30a))

## [1.2.2](https://github.com/gr8monk3ys/remedi/compare/v1.2.1...v1.2.2) (2026-09-07)

### Bug Fixes

- **search:** let the primary search path state a policy refusal ([#114](https://github.com/gr8monk3ys/remedi/issues/114)) ([3959fd7](https://github.com/gr8monk3ys/remedi/commit/3959fd72a93e58e5d1b5a2528f422c219f95403c))
- **seed:** report the catalogue it actually has, and name what it drops ([#115](https://github.com/gr8monk3ys/remedi/issues/115)) ([ef1c151](https://github.com/gr8monk3ys/remedi/commit/ef1c1513758042d2da3fb9b0461834b4f91237ce))
- **seed:** separate the catalogue from the demo fixtures ([#112](https://github.com/gr8monk3ys/remedi/issues/112)) ([9c02157](https://github.com/gr8monk3ys/remedi/commit/9c02157824d786e1c9ea78ac884151d8a95791e3)), closes [#111](https://github.com/gr8monk3ys/remedi/issues/111)

## [1.2.1](https://github.com/gr8monk3ys/remedi/compare/v1.2.0...v1.2.1) (2026-09-04)

### Bug Fixes

- **safety:** match a recorded interaction by phrase, not by loose words ([#106](https://github.com/gr8monk3ys/remedi/issues/106)) ([3a98471](https://github.com/gr8monk3ys/remedi/commit/3a984715e22fd0ef740e14aa4b4bda3a16cdb83e))
- **safety:** route every write path through the policy gate ([#99](https://github.com/gr8monk3ys/remedi/issues/99)) ([785be9f](https://github.com/gr8monk3ys/remedi/commit/785be9f6ffa53fb403c3764a0ed7bb53276c3a69))
- **safety:** source forbidden pairs from the recorded Drug Interactions ([#98](https://github.com/gr8monk3ys/remedi/issues/98)) ([06c2975](https://github.com/gr8monk3ys/remedi/commit/06c2975caaa5702f1b6e58c35d408474698305fb))
- **safety:** unmap the SSRI class, not just the one pair we recorded ([#110](https://github.com/gr8monk3ys/remedi/issues/110)) ([97dd647](https://github.com/gr8monk3ys/remedi/commit/97dd64743734b910918586e23aa05e2998de2f3e))

## [1.2.0](https://github.com/gr8monk3ys/remedi/compare/v1.1.0...v1.2.0) (2026-09-04)

### Features

- **safety:** make a Replacement Type unforgeable and a refusal explicit ([#96](https://github.com/gr8monk3ys/remedi/issues/96)) ([e5f61f0](https://github.com/gr8monk3ys/remedi/commit/e5f61f0f40b09a29e29b2043800598cbe4a6def5))

### Bug Fixes

- **safety:** key the remedy policy on substance identity, not the label's name ([#94](https://github.com/gr8monk3ys/remedi/issues/94)) ([7d9e79b](https://github.com/gr8monk3ys/remedi/commit/7d9e79b097ab61347f27b90f527f83d2c9f43f2b))

## [1.1.0](https://github.com/gr8monk3ys/remedi/compare/v1.0.0...v1.1.0) (2026-09-03)

### Features

- **ui:** redesign the interface around hairlines, mono labels and one accent ([#81](https://github.com/gr8monk3ys/remedi/issues/81)) ([9d05558](https://github.com/gr8monk3ys/remedi/commit/9d05558f7b24957fdbd1ca4c09a7ba020b0b2406))

### Bug Fixes

- **api:** surface the kit's auth primitives and stop the 401/403 contradiction ([#92](https://github.com/gr8monk3ys/remedi/issues/92)) ([772a4ce](https://github.com/gr8monk3ys/remedi/commit/772a4ce197ff8260bc482b35348c3eced10cb722))
- **db:** scope per-user reads and writes by owner in the query layer ([#90](https://github.com/gr8monk3ys/remedi/issues/90)) ([2b4469f](https://github.com/gr8monk3ys/remedi/commit/2b4469fd277ec74f07a0731d4ec64bbd0ba77a8a))
- **interactions:** make a failed interaction check impossible to read as an all-clear ([#86](https://github.com/gr8monk3ys/remedi/issues/86)) ([add6c26](https://github.com/gr8monk3ys/remedi/commit/add6c26041217df17dc131ba64fd71a43756daa6))
- **remedies:** make the mapping safety rules a rule, not a coincidence ([#87](https://github.com/gr8monk3ys/remedi/issues/87)) ([0abdfcc](https://github.com/gr8monk3ys/remedi/commit/0abdfcc2e503de7e9a492f4fe401f4a2b6a6bb80))
- **search:** stop reporting an outage as "no remedies found" ([#89](https://github.com/gr8monk3ys/remedi/issues/89)) ([6ac75d1](https://github.com/gr8monk3ys/remedi/commit/6ac75d13802ee60cb6ffc7e44065637ffd78dde8))
- **security:** stop trusting a client-supplied cf-connecting-ip for rate limiting ([#82](https://github.com/gr8monk3ys/remedi/issues/82)) ([32a8d47](https://github.com/gr8monk3ys/remedi/commit/32a8d47c4de8f5ff01238ab4f428c7f7ea127956))
- **ui:** load the Tailwind theme for real, and guard the built CSS ([#79](https://github.com/gr8monk3ys/remedi/issues/79)) ([e0c75d3](https://github.com/gr8monk3ys/remedi/commit/e0c75d37db1a04acd36ac0227a154c72686667b0))
- **ui:** make the Tailwind theme actually load and guard the built CSS ([e0c75d3](https://github.com/gr8monk3ys/remedi/commit/e0c75d37db1a04acd36ac0227a154c72686667b0))

## 1.0.0 (2026-08-19)

### Features

- add test coverage for the weekly-digest cron route ([#68](https://github.com/gr8monk3ys/remedi/issues/68)) ([e0e80cf](https://github.com/gr8monk3ys/remedi/commit/e0e80cfb6d2124afc021362e7a9f1422bcc6125d))
- **admin:** add admin console ([63b4c6a](https://github.com/gr8monk3ys/remedi/commit/63b4c6a18cc6f4621cb7223b0d5e3d2f870b0b57))
- **api:** add REST API routes ([1ac7eee](https://github.com/gr8monk3ys/remedi/commit/1ac7eeec7b1daf1c779333548ff3584dfd843af4))
- **app:** add marketing pages for pricing, comparison, and legal ([ee3a29c](https://github.com/gr8monk3ys/remedi/commit/ee3a29cfb692e5b7e14ecc58f8091d8d9ed809ac))
- **app:** add remedy tracking and user dashboard ([848881c](https://github.com/gr8monk3ys/remedi/commit/848881c7985d8d416f109be987ffa9d7c48eebfb))
- **app:** add root layout, landing page, and global styles ([9ca91c2](https://github.com/gr8monk3ys/remedi/commit/9ca91c28d1e8bfc0b3a9b1f790322169874b6993))
- **components:** add reusable UI component library ([e20dfe9](https://github.com/gr8monk3ys/remedi/commit/e20dfe9ebbbe6d9908e0ac12417480d036b9a14f))
- **data:** curate remedy mappings for the 26 drugs that had none ([#73](https://github.com/gr8monk3ys/remedi/issues/73)) ([8e4d051](https://github.com/gr8monk3ys/remedi/commit/8e4d05179d2635f295ca4e29ac545d2b40fafba3))
- **db:** add Prisma schema, migrations, and client config ([f467c85](https://github.com/gr8monk3ys/remedi/commit/f467c8548c5ddc0483cd43e07a9ed1c3ac800458))
- **hooks:** add shared React hooks ([ca980a6](https://github.com/gr8monk3ys/remedi/commit/ca980a66da42388637af56dbfe51c45f8f33ded9))
- **lib:** add core domain logic, auth, and utilities ([654ce0f](https://github.com/gr8monk3ys/remedi/commit/654ce0fc4fd7509fac5a034b229b31e2f3750c04))
- **observability:** add Sentry error monitoring ([e141bc7](https://github.com/gr8monk3ys/remedi/commit/e141bc727e82c0f5d253091b7fdac79d5e34568c))
- **types:** add shared type definitions and request proxy ([82e4916](https://github.com/gr8monk3ys/remedi/commit/82e4916458fa4ab1ec6cf2253a27d6b70003ec70))

### Bug Fixes

- repair safety-critical defects found by a repository audit ([#69](https://github.com/gr8monk3ys/remedi/issues/69)) ([94338f6](https://github.com/gr8monk3ys/remedi/commit/94338f695ade5200357af1eb66256b39c7f72daa))
