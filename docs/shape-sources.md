# 宇浩系列、大观合作方案及易码的课程数据

## 版本与范围

光华、星陈、卿云、日月、灵明采用朱宇浩发布的 v3.13.0，每套均读取自己的 Rime 单字全码和简繁词库。字根键位与读音据官网固定版本。五套方案沿用同一份全息拆分，取码时分别执行各自的规则。例如「靈」保留七根「雨口口口工人人」，字形对照可以看见实际略过的根。[官网方案目录](https://shurufa.app/docs/) · [v3.13.0 原始发布](https://github.com/forfudan/yuhao-ime-release/releases/tag/v3.13.0) · [官网字根表固定版本](https://github.com/forfudan/yu/tree/35c072fd4a74ac4ba1cff9a09eece0b889735c79/src/public)

| 方案 | 字根 | 单字 | 独立词码 |
| --- | ---: | ---: | ---: |
| [光华](https://shurufa.app/docs/light) | 397 | 7,477 | 78,925 |
| [星陈](https://shurufa.app/docs/star) | 397 | 7,615 | 78,974 |
| [卿云](https://shurufa.app/docs/joy) | 397 | 7,615 | 78,974 |
| [日月](https://shurufa.app/docs/ming) | 397 | 7,615 | 77,844 |
| [灵明](https://shurufa.app/docs/ling) | 397 | 7,615 | 78,786 |
| [吉旦饼](https://shurufa.app/docs/wafel) | 397 | 7,426 | 2 |
| [魔灵](https://shurufa.app/ime/moling) | 397 | 7,390 | 0 |
| [星月](https://shurufa.app/ime/xingyue) | 397 | 7,614 | 53,131 |
| [月灵](https://shurufa.app/ime/yueling) | 398 | 7,614 | 76,691 |
| [妖灵](https://shurufa.app/ime/yaoling) | 397 | 7,614 | 76,782 |
| [未央](https://shurufa.app/ime/weiyang) | 397 | 7,614 | 77,088 |
| [易码](https://yb6b.github.io/yima/easy-code/) | 463 | 8,224 | 0 |

词、字分开建表。课程从本站简繁学习字词中取材，单字保留教学字根本身，另收作者用作编码示例的方案名。每个宇浩系列单字都按本方案的根表和取码规则计算，并核对作者发布的完整单字码。仅当二者一致时收录。词语直接查该方案的词典，组成该词的各字须有匹配的教学拆分。简繁共用同码词去重，原字形照录。

单字和词的先后次序采用本站共同的学习字词次序。字根根据它们在本方案这些常用字中的实际覆盖安排，按键和写法用于并列时的稳定排序。易码保留作者字根课的原序。

## 分清字根、全码和整词

- 星陈的「一」作为字根记作 `Fi`，作为汉字输入时全码为 `Fii`。卿云的「一」作为汉字则是 `Fi`。两者取码规则分别处理。
- 同样的「日月」两根，星陈的「明」为 `JWyr`，卿云为 `JYv`，日月为 `JNe`，灵明为 `HrLe`。编写课程时保留大小码的教学写法。
- 日月和灵明的字长度可变，某个字词的整词码须查本方案词库。日月有「宇浩」的 `dmckd`，官方普通词表未给「一下」独立词码。灵明原词表则明确收有「一下」的 `fha`。
- 吉旦饼教学采用常规三码输入，并核对作者 20241001「into」包的基础表。取普通词典列出的「吉旦饼」「吉旦餅」，依其导入的四码单字表和原生词编码器得 `gjxq`、`gjjq`。基础表里另有随候选选择键使用的简词。[吉旦饼作者发布](https://github.com/lost-melody/rime-smyh/releases/tag/v202410011800)
- 魔灵按官网指向 20260603 配置的开发者单字结果核对。该源文件仅含单字，其课程提供字根与单字练习。月灵「禾」的官网字根表写作 `ŝe`，作者发布的实际键码为 `she`，课程使用实际可按的键。
- 易码独立使用作者网站的 easy-code 资料及其单字反查规则。每个取码部件对应一键，部件序列也含二笔和末笔提示。作者教学表包含 693 条二简与 7,531 条三码，「这」学 `OA`，「近」学 `OAP`。作者的网页体验、练习和该份数据覆盖单字。字根采用原版 outi-yima 字体，含全部 463 个课程字根，包括 131 个私用区字形。[易码作者教学源码](https://github.com/yb6b/yima/tree/29545338b3cee98a85962d4cd19ee259bd988e4b)

## 合作方案的原始版本

| 方案 | 核对来源 |
| --- | --- |
| 魔灵 | [Dieken/code_genie](https://github.com/Dieken/code_genie/tree/489177c432b0446e051349e05a6950990e2f8687/moling/moling-output/output-20260603-072215/thread-03) |
| 星月 | [PillowMonth/starmoon-ime](https://github.com/PillowMonth/starmoon-ime/tree/5ff01f83bdbc96945f9cd5478eb1c7abcfb12049) |
| 月灵 | [PillowMonth/yueling-ime](https://github.com/PillowMonth/yueling-ime/tree/79e82e4f087a4ac872a054e22ea27c6deeed7e57) |
| 妖灵 | [Evildoer-Yao/yaoling-ime](https://github.com/Evildoer-Yao/yaoling-ime/tree/66983cc239cb58c685cede4dc5607bc7ef8b95e4) |
| 未央 | [Evildoer-Yao/weiyang-ime](https://github.com/Evildoer-Yao/weiyang-ime/tree/c22eac6bcc153b924c28abbd2c36e334bca3619b) |

## 徐码与声笔猛码

徐码采用 forfudan/xuma 中的拆分整理表和原词典，共 355 个单根键位、7,444 个教学字、26,699 个独立词码。`{畏下}` 等描述各表示一个字根，练习按完整的根名显示。[徐码拆分资料与词表](https://github.com/forfudan/xuma/tree/5ec930582ff46c562508f5747250a69dee229bbf)

声笔猛码 11.0 采用作者的单字、基础词和扩展词数据，共 434 个字根、7,444 个单字全码和 60,250 个原词码。4,371 个单字的参考拆分经官网分根数据及实际前三键交叉核对，其余单字只给出作者的编码。[声笔作者源表](https://github.com/sbsrf/sbsrf/tree/1fc45eb39f6064407325d2bcf22cd745791a4505) · [宇浩官网整理的字根表](https://github.com/forfudan/yu/blob/35c072fd4a74ac4ba1cff9a09eece0b889735c79/src/public/zigen-sbmm.csv)

运行 `python scripts/prepare_external_shapes.py` 可重建这两套资料。加 `--check` 会下载并核对固定来源，逐字节验证已发布的数据。

## 天码

天码保留宋天发布的全码、逐字拆分与 Rime 词典中的实际词码，字根键码优先采用作者的原表。课程含 523 项字根、7,685 个单字、69,420 个词。例字「明」拆为日、月，全码 `dmyr`。字根显示使用作者原版 sky.woff。共同课程词表负责选词与排序，词码从随附词典查询。[天码官网](https://soongsky.com/sky/) · [固定来源](https://github.com/soongsky/soongsky.github.io/tree/119d7284d82ad02a9b10996e7e82f2f1b5b03e6e)

运行 `python scripts/prepare_tianma.py --check` 可独立重建、比较教学表及字体。天码 Rime 发布为 RAR 内嵌 ZIP，解包需 libarchive 的 bsdtar，Windows 自带的 tar.exe 可用。字根异体同时参考宇浩官网的天码根表。[天码教学页](https://shurufa.app/ime/sky)

## 五笔与数字王码

五笔 86、98、新世纪各自保留原始字根图、识别码图与 15,432 个字的编码。五笔词语专项按该版单字编码及相应词语取码规则练习。数字王码使用原查询表的数字答案；四套数字方案仅出字根及单字题。原图顺序、原档摘要及重建命令见[王码对照的数据说明](data.md#王码对照)。从同一原档重建教学索引可运行 `python scripts/prepare_wangma_course.py "王码七方案离线查询.zip" --check`。

## 复现与核对

需要 Python 3.10 或更新版本，只用标准库。在仓库根目录运行下列命令，脚本按 `scripts/prepare_shape_sources.json` 下载并校验原始文件，将其缓存在 `.local/yu/`。生成时还要读取仓库中的两份潇明课程来确定共同词目，并读取通用学习优序 `public/data/shape-wangma-order.json`。已发布的网站可直接使用仓库内建好的数据。

```sh
python scripts/prepare_shape_courses.py
python scripts/prepare_shape_courses.py --check
```

宇浩系列与吉旦饼的原始资料分别适用作者标明的 CC BY-NC-ND 4.0。课程保留原字根、取码和出处，进行字词筛选、排序和存储格式转换。易码附带作者仓库原许可 `public/data/shape-yima-LICENSE.txt`，字体文件逐字节保留。[宇浩许可](https://github.com/forfudan/yuhao-ime-release/blob/v3.13.0/LICENSE.txt) · [吉旦饼许可](https://github.com/lost-melody/rime-smyh/blob/f95709bed8f1872d3912894d9c70220eb0cfbfb1/LICENSE.txt) · [易码作者仓库许可](https://github.com/yb6b/yima/blob/29545338b3cee98a85962d4cd19ee259bd988e4b/LICENSE)
