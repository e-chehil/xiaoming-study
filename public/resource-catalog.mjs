export const DATA_COMMIT='5fb4dff40e1ad37b2daab3a6fcda5342767c8c91';
export const RESOURCES=Object.freeze({
  "simplified": {
    "id": "simplified",
    "path": "data/learning-runtime.json",
    "bytes": 12864783,
    "sha256": "2a7f65acbe815b29528941b988414904ccc84694f32044b3b5ae06c2e0e1c8ee"
  },
  "traditional": {
    "id": "traditional",
    "path": "data/traditional/learning-runtime.json",
    "bytes": 12442409,
    "sha256": "3698ac5ca22e63756e48aeb6ce7f1c6ad268f2067079df3b00f2a76345aeea59"
  },
  "wangma": {
    "id": "wangma",
    "path": "data/wangma.json",
    "bytes": 3425959,
    "sha256": "d254fcf8c2e5197efe5f1578236f6cac0b97367ec72b697a83e177bbf7d6d3d6"
  },
  "dictionary": {
    "id": "dictionary",
    "path": "data/cedict/dictionary.json",
    "bytes": 11145457,
    "sha256": "19ff0ca3d6131b02557d27b11775b90e1b443da5c272a6970e3c7034bdfbfc98"
  },
  "shape-joy": {
    "id": "shape-joy",
    "path": "data/shape-joy.json",
    "bytes": 1717591,
    "sha256": "9b4ab3139313c2534ef1708ef8b90db1f1fedcca1f42cac6391f53d097f396e1"
  },
  "shape-light": {
    "id": "shape-light",
    "path": "data/shape-light.json",
    "bytes": 1711849,
    "sha256": "7852d4fd86b2c142279c71585168c45f7aeda4705241ff51185ae0b43398c1da"
  },
  "shape-ling": {
    "id": "shape-ling",
    "path": "data/shape-ling.json",
    "bytes": 1719819,
    "sha256": "426e0518c633c4e27386397a53dca68eb94d9abbcb1c21efadf1da480107a73b"
  },
  "shape-ming": {
    "id": "shape-ming",
    "path": "data/shape-ming.json",
    "bytes": 1782935,
    "sha256": "ec34a8827b614754d6185d2ec42312c3f7631c050f513f338ba9990454467ee3"
  },
  "shape-moling": {
    "id": "shape-moling",
    "path": "data/shape-moling.json",
    "bytes": 212767,
    "sha256": "74a7d0c8fc414905601a628d6ce772a76749f29856d08bb5284ede34cf4aaf4b"
  },
  "shape-star": {
    "id": "shape-star",
    "path": "data/shape-star.json",
    "bytes": 1719505,
    "sha256": "a3060b78ab629479ca435d6fd1b3ec854b36ff4066968aed1a8950feb41d843c"
  },
  "shape-tianma": {
    "id": "shape-tianma",
    "path": "data/shape-tianma.json",
    "bytes": 1538599,
    "sha256": "799e4a484894dfd1f7de42af82fb0d654f9f617a40575af4d919f592f9d941bd"
  },
  "shape-wafel": {
    "id": "shape-wafel",
    "path": "data/shape-wafel.json",
    "bytes": 204792,
    "sha256": "32045694b347df9ec08cdb9edf4b4138a4ee935721680b8f0db027083baa29c4"
  },
  "wangma-order": {
    "id": "wangma-order",
    "path": "data/shape-wangma-order.json",
    "bytes": 951478,
    "sha256": "88aacdc1b8504ca591c8775eff7b9c880266d198f561916e4b328934f09093b2"
  },
  "shape-weiyang": {
    "id": "shape-weiyang",
    "path": "data/shape-weiyang.json",
    "bytes": 1695480,
    "sha256": "725994aae4060c4f2a5105a965386c7f39cfd93f92fbb3ac9b23d5d578ad3d0e"
  },
  "shape-xingyue": {
    "id": "shape-xingyue",
    "path": "data/shape-xingyue.json",
    "bytes": 1225819,
    "sha256": "5f4d47b99a22a696c689d47576239f98a459301f6b92fd89292bad0eb8894a09"
  },
  "shape-yaoling": {
    "id": "shape-yaoling",
    "path": "data/shape-yaoling.json",
    "bytes": 1685943,
    "sha256": "ac576ae8992a3a304922e21aa55716bd478a3a61d45d018b01e95baf126ae8e3"
  },
  "shape-yueling": {
    "id": "shape-yueling",
    "path": "data/shape-yueling.json",
    "bytes": 1681751,
    "sha256": "99fc329346050b1079452a0b45ee0dcc277ecb0a4b8fd3a34cca02596c461233"
  },
  "shape-sbmm": {
    "id": "shape-sbmm",
    "path": "data/shape-sbmm.json",
    "bytes": 1392111,
    "sha256": "7cff3b627d09892cdd4e3395afc9c671d7a2fc45843742a45fcf8713541eda27"
  },
  "shape-xuma": {
    "id": "shape-xuma",
    "path": "data/shape-xuma.json",
    "bytes": 791387,
    "sha256": "058419e0d20e1d9d036ab6e69fb1ccef4a460db76d2836f877163d26060fd6b4"
  },
  "shape-yima": {
    "id": "shape-yima",
    "path": "data/shape-yima.json",
    "bytes": 231659,
    "sha256": "c1a5e174239fe2e2f97ac91639ee510c0e28b18eaf8046c5031c6d4e5a3d845d"
  }
});
export const SOURCE_POLICY=Object.freeze({mirrors:['https://cdn.jsdmirror.com'],official:'https://cdn.jsdelivr.net',thirdParty:true});
export function resourceSources(record,base=new URL('./',import.meta.url),policy=SOURCE_POLICY){
  const own=new URL(record.path,base).href;
  if(['localhost','127.0.0.1','[::1]'].includes(base.hostname))return [own,own];
  const fixed='/gh/e-chehil/xiaoming-study@'+DATA_COMMIT+'/public/'+record.path;
  const urls=[...(policy.thirdParty?policy.mirrors.map(origin=>origin+fixed):[]),own,...(policy.thirdParty?[policy.official+fixed]:[]),'https://e-chehil.github.io/xiaoming-study/'+record.path,'https://xiaoming-study.netlify.app/'+record.path];
  return [...new Set(urls)];
}
