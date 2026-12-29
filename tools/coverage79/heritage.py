"""Compare IDs, not photographs. Source HTTP response is optional for offline reproduction."""
import pathlib,json,sys,re,hashlib,collections
P=pathlib.Path(sys.argv[1]);source=P/'heritage-minsk-map.json'; norm=pathlib.Path('tools/coverage79/heritage-codes.json')
if source.exists():
 raw=source.read_bytes();v=json.loads(raw);assert len(v['Exhibits'])==v['Count']; facts=[[i['Code'],bool(i['ParentId']),bool(i['IsComplex'])] for i in v['Exhibits']]
 norm.write_text(json.dumps({'date':'2026-12-29','query':'heritage.gov.by/map · Areas=[minsk], Forms=[immovable]','rawSHA256':hashlib.sha256(raw).hexdigest(),'counts':facts},ensure_ascii=False,separators=(',',':'))+'\n')
v=json.loads(norm.read_text());rows=v['counts']; refs=json.load(open('data/coverage79/manifest.json'))['heritageRefs'];codes=collections.Counter(c for r,_,_ in rows for c in re.findall(r'7\d{2}[А-Я]\d{6}',r or ''))
intact={r[0] for r in rows if r[0]};both=sorted(set(refs)&set(codes));removed=sorted(set(codes)-set(refs)); extra=sorted(set(refs)-set(codes));duplicates={i:x for i,x in refs.items() if len(x)>1}
result={'date':v['date'],'registryRows':len(rows),'subobjects':sum(r[1] for r in rows),'complexes':sum(r[2] for r in rows),'distinctUnmodifiedRegistryCodes':len(intact),'exactUnmodifiedMatches':len(intact&set(refs)),'registryCodesWithoutExactOsmRef':len(intact-set(refs)),'osmRefsWithoutExactRegistryCode':len(set(refs)-intact),'distinctBaseCodesAfterStrippingSuffix':len(codes),'osmRefCodes':len(refs),'groupedBaseCodeMatches':len(both),'registryWithoutSameBaseOSMCode':len(removed),'osmWithoutSameRegistryBaseCode':len(extra),'sameCodeMultipleOSMIDs':duplicates,'duplicateRegistryCodes':{k:c for k,c in codes.items() if c>1},'verifiedExamples':[{'url':o['url'],'codes':o['refs'],'matched':{c:refs.get(c,[]) for c in o['refs']}} for o in json.load(open('tools/coverage79/heritage-examples.json'))]}
pathlib.Path('docs/coverage79/heritage-check.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print({k:v for k,v in result.items() if not isinstance(v,(list,dict))})
