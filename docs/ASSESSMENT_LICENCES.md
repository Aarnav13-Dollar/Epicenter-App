# Assessment licences

Checked against official sources on 30 November 2026.

| Test | Instrument | Licence | Use here |
|---|---|---|---|
| Interests | O*NET Interest Profiler Short Form, 60 items, [official PDF](https://www.onetcenter.org/dl_tools/ipsf/Interest_Profiler.pdf) | [O*NET Tools Developer License](https://www.onetcenter.org/license_toolsdev.html): worldwide, royalty-free, includes commercial use | All 60 items, verbatim, scored as published (a tick counts one). Only the software differs, which the licence says is not a modification. Purpose is unchanged: career exploration |
| Working style | IPIP Big-Five Factor Markers, [50-item version](https://ipip.ori.org/new_ipip-50-item-scale.htm) | Public domain. [Official page](https://ipip.ori.org/newPermission.htm): permission "for any purpose, commercial or non-commercial" | All 50 items, verbatim, published order and keying |
| Reasoning | Epicenter originals | Our own | 16 items, four each: verbal, number and letter series, patterns, 3D rotation |
| Your story | Epicenter originals | Our own | Seven open questions |
| University and life (Stage 15) | Ten Epicenter questions, and eight IPIP statements read on 1 December 2026: [TCI Initiative](https://ipip.ori.org/newTCIKey.htm), [NEO Assertiveness and Achievement-striving](https://ipip.ori.org/newNEOKey.htm), [JPI-R Risk-Taking](https://ipip.ori.org/newJPI-RKey.htm) | Ours, and public domain | Statements verbatim, published keying. A subset of each scale, so it is never reported as a scale score. Risk items about recklessness, danger or breaking rules were left out: they are the wrong thing to ask a minor |

## Why not ICAR

The brief asked for ICAR sample items. Its current terms do not allow it. The [project page](https://sms.statistik.tu-dortmund.de/en/research/projects/completed-research-projects/international-cognitive-ability-resource-icar/) says ICAR "is intended for academic use exclusively" and answers "No" to building a commercial product. [PsychArchives](https://psycharchives.org/en/item/be35b8b4-2bc7-4691-964d-52cfc1cf17a9) distributes the items under its Scientific Use License. Older pages that call ICAR public domain conflict with this. The licence PDF itself returned HTTP 500, so its clauses were not read directly.

No ICAR item is used or imitated. If the PO wants ICAR, written permission from the maintainers is needed first.

## Limits to state plainly

- The reasoning items have no norms and no validation study. They compare a student's areas with each other. They are never shown as a percentile or IQ.
- The mapping from interests to university fields, and which fields bridge to which, is Epicenter's own judgement (`packages/ai/src/compass-fields.ts`). A counsellor should review it.
- O*NET asks users to [register their use](https://www.onetcenter.org/IP.html) of the Interest Profiler. TODO(PO): register.
- Keys for the reasoning items are readable in this repository. They are not readable through the app or API.
