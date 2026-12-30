# Source data for course authoring

**Research state: 30 December 2026.** This is the source-layer design for the browser MCP. It separates curriculum facts, technical facts and teaching observations so a source can help an author without becoming a copied lesson. “Local corpus” means Syntax downloads an authorized, versioned source set and searches its own copy during authoring. It does not mean Gemini crawls a site or sends an API request for every lesson.

## What Syntax needs from a source

```text
course brief
    │
    ├── curriculum records ──▶ scope, expectations, course order
    ├── technical references ─▶ checked facts, syntax, version details
    └── teaching observations ▶ choices to test in Syntax's own writing
```

These are different jobs. A curriculum says what a class must cover. A language or library reference says what the system does. freeCodeCamp is now the current reference for curriculum shape and coding practice. Its repository is downloadable, but its README says the curriculum resources are copyrighted; the code's BSD license does not grant a curriculum-content license.

The model should not receive a downloaded corpus or a giant search result. Syntax should retrieve a few small, relevant records, label where each came from, then pass them beside the learner's current knowledge and the lesson task. The model writes the explanation in its own words and examples. The course checker verifies structure and playable exercises; source references help a reviewer verify claims.

There are two separate pipelines:

```text
maintainer/import job                         each Gemini authoring call
─────────────────────                         ─────────────────────────
download a whole authorized set              query Syntax's local index
validate + normalize + record rights          filter by class, version, topic
write immutable corpus snapshot               return a few source records
activate snapshot after audit                  build lesson brief from those
```

The provider is not contacted while Gemini is writing. Refresh is an explicit, repeatable import operation, not a hidden MCP side effect. A course run pins one corpus snapshot so a resumed chat cannot silently change its scope or citations.

## Provider evidence

| Source | What is verified | Limit | Place in Syntax |
|---|---|---|---|
| freeCodeCamp curriculum | The full public `freeCodeCamp/freeCodeCamp` repository was checked out at commit `08edc915`. Its current v9 structure is explicit JSON: curriculum → superblocks → chapters → modules → ordered blocks, with challenge content in Markdown. The contribution guides distinguish theory lessons, workshops, labs, review pages and quizzes by the learner's job. | The repository README says curriculum content is copyrighted by freeCodeCamp. Its BSD-3-Clause license covers software, not `/curriculum` teaching material. Public download is not permission to index, send to Gemini, display, or redistribute the lessons. Its core examples are mostly web-development topics, so it is a structural and instructional-process reference, not a Java or Ontario source of truth. | Study the complete repository locally for progression, activity roles, step continuity and review design. Record our own principles and citations. Do not copy lesson prose, examples, projects, or bulk-index its curriculum. Recheck the source's exact rights before any content ingestion. |
| W3Schools | Its current Terms permit research, citation, commentary and linking. They say site content is owned by W3Schools, prohibit scraping, and disallow mass or verbatim copying for teaching. | No official full-site download or bulk-content licence was found. The terms prohibit crawling/scraping and say mass or verbatim teaching copies are not permitted. A local full mirror would need explicit written permission and a defined licence. | Hand-read relevant pages for the benchmark; keep our own instructional observations, short attributed quotations where appropriate, and links. Do not build a crawler or ingest W3Schools content. If permission is obtained, import only the licensed scope and follow its retention, model-use and display terms. |
| 1EdTech CASE | CASE 1.1 defines a hierarchical JSON/REST exchange model for standards, items, identifiers and associations. | CASE is a format and service specification, not a source of Ontario standards. A provider must publish the data. | Shape Syntax's normalized curriculum records so a CASE adapter can fit later. No dependency on CASE for the first release. |
| ASN | Machine-readable expectation text, rich metadata, relationships and stable HTTP identifiers are documented. ASN offers whole sets as RDF/XML or JSON. | A record existing in ASN does not prove that it is the current course document or complete for a subject. Verify issuer, version and source document per set. Search found Ontario Grade 11–12 science (valid 2008), but not the target Grade 10 set yet. | Strong candidate for batch ingestion after an exact course-set coverage and rights audit. |
| Ontario Ministry curriculum | The official Ministry pages provide the curriculum PDFs and addenda; the MPM2D addendum says it applies from September 2022. | Ontario says Crown material may be copied commercially only under a licence unless that specific item is clearly under OGL-Ontario. The curriculum PDF is not shown as OGL in the source checked. Don't assume a public PDF or an ASN record grants Syntax commercial storage/model-use rights. | Source of truth for verifying course coverage and versions. For a commercial local corpus, obtain the required permission or verify an explicit open licence on the exact item first. |
| Common Standards Project | Its developer page documents JSON standards access and API keys; it says its standards are derived from ASN and carry CC BY 3.0 attribution. | Coverage, record freshness, terms and current endpoint behavior need to be checked for each target course. Its broad US coverage does not establish complete Ontario secondary coverage. | Optional importer, after testing the exact Grade 10 sets and preserving attribution. |
| Ontario DCP content endpoint | The endpoint reported in the handoff returns structured JSON through `/content/api/items`. | The endpoint has no public API specification or stated stability/rate contract in the material checked. Its use was discovered from a third-party importer. The Ontario Data Catalogue says each dataset needs an applicable licence; endpoint reachability is not a licence. | Do not make it a production dependency yet. Ask the Ministry about an approved feed, terms, and supported course coverage. Keep an adapter seam for a verified answer. |
| StandardGraph | Open-source MIT MCP code; tools search standards, retrieve a standard, show progression, and expose a prerequisite path. Its current README lists Ontario in math, science and ELA coverage. | The code licence does not license every source dataset. Its README says international and AP records are extracted from PDFs and its crosswalks are generated; it warns mappings are not human verified. Grade 10 course coverage and original source/version must be checked before trusting any result. | Study its query shapes and prerequisite graph; treat results as leads, never as the authority for a school course. |
| MDN MCP | Mozilla offers search, documentation and browser-compatibility tools for web-platform references. | Mozilla labels it experimental, says it may be withdrawn, and says it stores query data. It does not answer Java, Minecraft or Ontario-curriculum questions. | Optional remote provider only for web-platform courses, after Gemini connector/privacy behavior is tested. |
| Fabric docs | Fabric has a public GitHub source repository for its docs. | The docs repository license is CC BY-NC-SA 4.0. That is not a fit for a commercial local mirror or model corpus. Do not treat GitHub's availability or the code licence as permission to ingest the prose. | Link to the exact versioned page while authoring. Use the docs to verify facts manually, and seek a separate commercial licence before building a searchable local copy. |
| Java references | Official Java/OpenJDK references are authoritative for language and API behavior. | A license on OpenJDK code does not automatically license the separately published documentation text for bulk storage, model input or redistribution. Audit the docs' own terms and exact version before ingesting. | Link and cite exact sections for factual review; keep locally authored summaries until a docs-specific reuse grant is verified. |

## Boundary on W3Schools

“Download it fully” is the right engineering shape for sources that grant a bulk-download and storage right: import once, normalize, index locally, and retrieve during authoring. W3Schools is a different case. Its current terms say content belongs to W3Schools, prohibit crawling/scraping, and list mass or verbatim teaching copies as not permitted. I found no official full-site download or bulk-content licence. A complete mirror therefore needs a written agreement first; a fast crawler or a hidden API call does not solve that permission gap. The useful work we can do now is:

1. Read the relevant pages manually as research and cite their canonical URLs in our review notes.
2. Record our own generalizable observations: the learner's prior knowledge, what a page makes them notice, which example proves it, and what the next exercise asks them to do.
3. Keep our benchmark examples as Syntax's own work. Do not copy their story, wording, or code examples.
4. Request written permission before adding a full W3Schools mirror or search provider. No scraper should be built in anticipation of approval.

This is not a preference for APIs over files. For a permitted source, the preferred path is the provider's complete file export or a pinned official archive. Runtime APIs are only for discovery or a documented refresh path; Gemini should search Syntax's indexed snapshot either way.

## Boundary on the freeCodeCamp study copy

The repository was downloaded as a complete, pinned source tree for local study, not as a Syntax content database. It is useful because its curriculum architecture and contributor guides expose how different kinds of learning work are sequenced. We can study a theory lesson beside a guided workshop and a less-guided lab, then turn the observed learner transitions into our own rules. We cannot infer permission to reuse the curriculum from the code's BSD license: freeCodeCamp's README explicitly treats `/curriculum` as copyrighted learning resources. Until a separate written grant says otherwise, Syntax keeps no copied FCC lessons, answer keys, project text, or bulk searchable copy in its product or model context.

This separation also keeps the references honest: freeCodeCamp guides curriculum shape and coding-practice progression; the hand-written Java benchmark and exact Java documentation guide Java correctness; the school brief and an authorized curriculum source define class coverage.

## Data model

Every imported record carries provenance and rights with its content:

```ts
type SourceRecord = {
  id: string;                 // provider's stable ID, never a title-derived ID
  provider: string;
  recordType: 'framework' | 'expectation' | 'technical-reference';
  title: string;
  body: string;               // only when the source licence permits storage
  canonicalUrl: string;
  parentId?: string;
  courseCode?: string;
  grade?: string;
  subject?: string;
  sourceVersion?: string;
  publishedAt?: string;
  retrievedAt: string;
  contentHash: string;
  licence: string;
  attribution: string;
  rights: {
    mayStore: boolean;
    mayIndex: boolean;
    maySendToModel: boolean;
    mayDisplayExcerpt: boolean;
    mayRedistribute: boolean;
    evidenceUrl: string;
    reviewedAt: string;
  };
};
```

Keep legal permissions as separate booleans because “we may download it” does not necessarily mean “we may send its text to Gemini,” “show it to a learner,” or redistribute it. Import refuses a set whose required permission is unknown. For link-only references, return the title, a short original summary, the canonical URL and the exact section identifier. Never silently turn a generated crosswalk into a fact: store the mapping method, confidence, direction and review status separately from the source standard.

## MCP shape

Start with two query tools, not one tool per provider. Import and refresh are maintainer/server jobs, not authoring tools exposed to Gemini:

```text
search_sources(query, purpose, courseCode?, grade?, subject?, provider?)
  → a short ranked list: id, title, source type, source version, licence/use,
    parent/course context, why it matched, canonical URL

read_source(id)
  → the one authorized record, its parent/neighbor links, provenance and rights
```

`purpose` is `curriculum` or `technical`. The model does not ask one search to mix “what the class must learn” with “how Java behaves.” If the authoring flow already knows the class and course code, Syntax supplies those filters instead of asking Gemini to invent them. The tool reply contains only the records needed for the next lesson brief, not the full indexed database.

Provider adapters own download, checksum, archive validation and source-specific parsing. A refresh produces a candidate snapshot; it does not replace the active snapshot until coverage, version, rights and record-count checks pass. Keep the original authorized archive plus normalized records, a manifest and hashes so an import is auditable and reproducible. The normalized record, not provider-specific JSON, crosses into course planning. Every adapter has a pinned fixture and tests for missing fields, pagination, version changes, attribution and rights. Live network calls are for controlled refreshes; course writing uses a versioned local snapshot so the same prompt can be reproduced later.

Syntax already uses Postgres for hosted server data, so the first production corpus should live there as source-set metadata plus normalized record rows. Give every refresh a snapshot ID, keep records immutable within that snapshot, and flip the active snapshot pointer in one transaction after checks pass. A raw export is retained only if its licence permits it and the file is small enough for the existing backup/deployment model; otherwise retain its URL, hash, importer version and normalized data. Do not introduce object storage or a vector database before a real licensed corpus demonstrates that Postgres cannot handle it. Use Postgres full-text search with exact course/version filters first. Curriculum lookup should start with stable expectation IDs and hierarchy, not semantic similarity; add embeddings only if measured authoring queries show lexical search misses useful technical references.

## How source data meets the existing authoring flow

```text
school brief ─▶ identify jurisdiction + course code ─▶ resolve source set
                                              │
                                              ▼
                                  blueprint: expectations + order
                                              │
                                  lesson brief: taught / next / source IDs
                                              │
                                              ▼
                                Gemini writes one lesson and cites claims
                                              │
                   checker: outcome coverage + page/action + source pointers
```

Curriculum IDs stay on outcomes and chapter coverage. A lesson brief receives only the relevant expectations and class constraints. Technical references are fetched when a specific claim needs checking. Teaching observations remain in human-written authoring guidance, not in the curriculum index.

If a chat stops, the existing saved blueprint remains the source of truth for scope and remaining outcomes. On resume, the tool reconstructs the same next chapter and source IDs from the saved plan version. A new chat must not re-run an unpinned search and silently change what the course claims to cover.

## First rollout gate

Before wiring a provider into authoring, prove all of these for one target course:

- We can name the issuing body and exact current document/version.
- The provider covers the actual course code and every required strand, including the learner's school-provided curriculum.
- The provider's rights allow the intended storage, model use and display. Attribution is retained.
- Parent/child order and stable expectation IDs survive import; no generated mapping is presented as official curriculum.
- The same query returns the same versioned records on a rerun, and a refresh shows what changed.
- In a matched Gemini trial, using source records improves scope and factual grounding without making explanations longer or making the model copy source wording.

First candidate: audit the exact Ontario Grade 10 math and SNC2D sets before loading either. ASN explicitly offers whole individual standard sets as JSON or RDF/XML for free, but “free download” is not enough to establish every storage, model-use or redistribution right; retain and review each set's own metadata and licence. Ontario's own reuse page says commercial reproduction of Crown material requires a licence unless the specific material is clearly labelled OGL-Ontario. The Ministry's MPM2D addendum applies from September 2022; include it when establishing course coverage, and don't label the 2005 file current by itself. For Java to Fabric, the docs are valuable technical sources but their content licences need their own audit: the Fabric docs repo currently identifies CC BY-NC-SA 4.0, so link to it rather than ingesting its prose in a commercial local corpus. Keep W3Schools as the hand-read writing benchmark. Do not build its mirror unless W3Schools grants permission in writing.

## Sources checked

- [W3Schools Terms of Service](https://www.w3schools.com/about/about_copyright.asp), updated 16 September 2026.
- [W3Schools About page](https://www.w3schools.com/about/default.asp), which describes its learning materials and Try it Yourself examples; no full-site download is linked there.
- [1EdTech CASE](https://www.1edtech.org/standards/case) and [CASE 1.1 REST/JSON binding](https://standards.1edtech.org/case/specifications/standards/v1p1/rest).
- [ASN FAQ](https://asn.desire2learn.com/content/asn-faqs).
- [ASN full-set downloads](https://asn.desire2learn.com/content/full-standards-download) and [the Ontario Grade 11–12 science record](https://asn.desire2learn.com/resources/D2687911) (valid 2008).
- [Ontario Grade 9 mathematics policy notice on the current Grade 10 basis and addendum](https://assets-us-01.kc-usercontent.com/fbd574c4-da36-0066-a0c5-849ffb2de96e/73cd68ae-6f54-46e4-85c6-73103f44875e/The%20Ontario%20Curriculum%20-%20Mathematics%20Grade%209%20De-streamed%20Course%202021_with%20Teacher%20Supports_v2.pdf#page=3).
- [Ontario Crown copyright and commercial reuse terms](https://www.ontario.ca/page/copyright-information).
- [Ontario MPM2D addendum issued Winter 2022](https://assets-us-01.kc-usercontent.com/fbd574c4-da36-0066-a0c5-849ffb2de96e/33c53293-eb4d-4254-902b-38b731fb9b91/Addendum%20to%20Principles%20of%20Mathematics_AODA.pdf#page=1).
- [Common Standards Project developer API](https://www.commonstandardsproject.com/developers).
- [Ontario Data Catalogue: About and licences](https://data.ontario.ca/en/about).
- [StandardGraph source and coverage](https://github.com/swoopeagle/standardgraph).
- [MDN MCP](https://developer.mozilla.org/en-US/mcp).
- [Fabric docs source repository and content licence](https://github.com/FabricMC/fabric-docs).
