import test from "node:test";
import assert from "node:assert/strict";
import { adjacentReadings, readingPage, inlineReadings, renderReadings } from "../static/ruby.mjs";

test("preserve printed readings in the source but show them once in ruby HTML",()=>{
  const text="\u{20BB7}　矢絣（やがすり） and tea [tiː]，衣（ㄧ）";
  const marks=inlineReadings(text).map(m=>({...m,row:0}));
  assert.equal(marks.length,3);
  const rows=[{value:text,text,at:0}];
  assert.equal(readingPage(rows,text,marks),"\u{20BB7}　<ruby>矢絣<rt>やがすり</rt></ruby> and <ruby>tea<rt>tiː</rt></ruby>，<ruby>衣<rt>ㄧ</rt></ruby>");
  assert.equal(rows[0].value,text);
});

test("locate side readings on vertical columns and above a horizontal foreign word",()=>{
  const rows=[
    {text:"\u{20BB7}彩",box:[10,20,50,100]},
    {text:"さい",box:[52,60,69,100]},
    {text:"Paris",box:[100,80,240,110]},
    {text:"paʁi",box:[102,63,238,78]},
    {text:"旁栏",box:[320,10,350,78]},
  ];
  assert.deepEqual(adjacentReadings(rows).map(m=>[m.base,m.reading,m.start,m.noteRow]),[["彩","さい",2,1],["Paris","paʁi",0,3]]);
});

test("separate OCR lines stay visible until someone accepts the linked reading",()=>{
  const rows=[{text:"梅花",at:0,box:[0,20,80,60]},{text:"méi",at:3,box:[0,1,39,19]}];
  assert.equal(readingPage(rows,"梅花\nméi",[]),"梅花\nméi");
  assert.equal(readingPage(rows,"梅花\nméi",adjacentReadings(rows)).trim(),"<ruby>梅<rt>méi</rt></ruby>花");
});

test("inlineReadings extracts candidates with UTF-16 ranges",()=>{
  const text="\u{1f642}矢絣（やがすり）花(hua1) tone [təʊn] книга（クニーガ）";
  assert.deepEqual(inlineReadings(text).map(m=>[m.base,m.reading,text.slice(m.start,m.end)]),
    [["矢絣","やがすり","矢絣"],["花","hua1","花"],["tone","təʊn","tone"],["книга","クニーガ","книга"]]);
});
test("ignore years, missing notes and URLs",()=>{
  assert.deepEqual(inlineReadings("圖（1892）音（）https://example.com/book(abc)"),[]);
});
test("escape untrusted source with linked reading",()=>{
  const text="<p>綿（めん）&";
  assert.equal(renderReadings(text,inlineReadings(text)),"&lt;p&gt;<ruby>綿<rt>めん</rt></ruby>&amp;");
});
test("escape the phonetic layer too",()=>{
  assert.equal(renderReadings("字",[{base:"字",start:0,end:1,reading:"<x>&"}]),"<ruby>字<rt>&lt;x&gt;&amp;</rt></ruby>");
});
test("suppress stale anchors and stale inline tails",()=>{
  const marks=inlineReadings("梅（うめ）");
  for(const text of ["竹（うめ）","梅（メ）"])assert.equal(renderReadings(text,marks),text);
});
test("sort non-overlapping anchors and ignore duplicates",()=>{
  const text="絹（きぬ）衣（ころも）",marks=inlineReadings(text);
  assert.equal(renderReadings(text,[marks[1],...marks]),"<ruby>絹<rt>きぬ</rt></ruby><ruby>衣<rt>ころも</rt></ruby>");
});
test("preserve UTF-16 positions around non-BMP characters",()=>{
  const text="\u{1F600}汉字\u{1F600}";
  assert.equal(text.length,6);
  assert.equal(renderReadings(text,[{start:2,end:4,base:"汉字",reading:"hàn zì"}]),"\u{1F600}<ruby>汉字<rt>hàn zì</rt></ruby>\u{1F600}");
});
