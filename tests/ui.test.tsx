import { renderToStaticMarkup } from 'react-dom/server';
import assert from 'node:assert/strict';
import App, { ChartPage, stepFlowDate } from '../src/App';
import { BirthEditor, selectBirthCity } from '../src/components';
import { DEFAULT_FORM, makeChart, toggleManualDst, solarFormLunar, lunarFormDate } from '../src/core';
import Assistant from '../src/pages/Assistant';
import Compare from '../src/pages/Compare';
import Library from '../src/pages/Library';
import Relationship from '../src/pages/Relationship';
import Research from '../src/pages/Research';
import Similar from '../src/pages/Similar';
import Liuren from '../src/pages/Liuren';

const form={...DEFAULT_FORM,date:'1990-01-01',time:'08:00',gender:'female' as const};
for (const [date, layer, delta, expected] of [
  ['2026-01-31', 'month', 1, '2026-02-28'],
  ['2026-03-31', 'month', -1, '2026-02-28'],
  ['2024-01-31', 'month', 1, '2024-02-29'],
  ['2024-03-31', 'month', -1, '2024-02-29'],
  ['2024-02-29', 'year', -1, '2023-02-28'],
  ['2024-02-29', 'year', 1, '2025-02-28'],
  ['2024-02-29', 'day', 1, '2024-03-01'],
  ['2026-12-31', 'month', 1, '2027-01-31'],
  ['2100-12-31', 'day', 1, '2100-12-31'],
  ['1900-01-01', 'month', -1, '1900-01-01'],
] as const) assert.equal(stepFlowDate(date, layer, delta), expected);

const original = { ...form, date: '1990-07-10', time: '00:30', timeApprox: true,
  calendar: 'lunar' as const, ...solarFormLunar('1990-07-10'),
  correction: 'solar' as const, longitude: '120', standardOffset: '8', actualOffset: '9' };
const shifted = toggleManualDst(original)!;
assert.equal(shifted.date, '1990-07-09');
assert.equal(shifted.time, '23:30');
assert.equal(lunarFormDate(shifted), shifted.date);
assert.equal(makeChart(shifted).uncertain, true);
assert.deepEqual(toggleManualDst(shifted), original);
for (const late of ['next-day', 'current-day'] as const) {
  const manual = makeChart({ ...shifted, late });
  const automatic = makeChart({ ...original, late });
  assert.equal(manual.solarClock, automatic.solarClock);
  assert.equal(manual.effectiveDate, automatic.effectiveDate);
  assert.equal(manual.branch, automatic.branch);
}

const chart=makeChart(form);
const noop=()=>{};
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null},configurable:true});
const home=renderToStaticMarkup(<App/>);
for(const label of ['工作台','我的命盘','问盘助手','资料与典籍','口径对照','双人合盘','相似命盘样本','小六壬','数据实验室'])assert.ok(home.includes(label),label);
const html=renderToStaticMarkup(<ChartPage form={form} setForm={noop} result={chart} setResult={noop} go={noop} save={noop} saved={[]} openSaved={noop} removeSaved={noop} exportSaved={noop} importSaved={noop} storageError="" onOpenLibrary={noop}/>);
assert.ok(html.includes('先看懂这张命盘'));
assert.ok(html.indexOf('先看懂这张命盘')<html.indexOf('THE CELESTIAL MAP'),'解读应先于命盘图呈现');
for(const label of ['命格总览','性格与自我','事业与工作','财务与资源','亲密关系','身体与照顾','手足与同辈','子女与照护','外出与环境','朋友与合作','家宅与居住','内心与休息','长辈与支持'])assert.ok(html.includes(label),label);
for(const label of ['本命','大限','小限','流年','流月','流日','流时','宫干飞星'])assert.ok(html.includes(label),label);
assert.ok(html.includes('修改资料')&&html.includes('chart-workspace'),'生成后应收拢资料并同时呈现盘面与解读');
assert.ok(html.includes('查阅开源解读'),'应能从解读找到开源数据入口');
assert.ok(html.includes('不是 AI 生成'));
assert.ok(html.includes('print-report')&&html.includes('打印 / 存为 PDF'));
assert.ok(html.includes('十二宫清单')&&html.includes('四方盘面'),'移动端盘面视图切换应就绪');
assert.ok(html.includes('向右滚动解读主题')&&html.includes('典籍直查'),'解读滚轮箭头与典籍联动入口应存在');
const decadeHtml=renderToStaticMarkup(<ChartPage form={form} setForm={noop} result={chart} setResult={noop} go={noop} save={noop} saved={[]} openSaved={noop} removeSaved={noop} exportSaved={noop} importSaved={noop} storageError="" viewState={{readingTopic:'overview',selected:null,view:'decade',date:'2026-06-01',flowTime:'12:00'}} onViewStateChange={noop}/>);
assert.ok(decadeHtml.includes('decade-strip')&&decadeHtml.includes('快捷切换十年大限'),'大限快捷条应能随状态保持与渲染');
const leapMonth = { ...form, calendar: 'lunar' as const, date: '', lunarYear: '2023', lunarMonth: '2', lunarLeap: true, lunarDay: '30' };
assert.match(renderToStaticMarkup(<BirthEditor value={leapMonth} onChange={noop} onSubmit={noop}/>), /小月（共 29 天）/);
assert.throws(() => makeChart(leapMonth), /农历日期/);
assert.equal(lunarFormDate({ ...leapMonth, lunarDay: '29' }), '2023-04-19');
assert.doesNotMatch(renderToStaticMarkup(<BirthEditor value={original} onChange={noop} onSubmit={noop}/>), /按夏令时减/);
const dst=renderToStaticMarkup(<BirthEditor value={{...form,date:'1990-07-01',time:'09:00',correction:'solar'}} onChange={noop} onSubmit={noop}/>);
assert.ok(dst.includes('历史夏令时提示')&&dst.includes('按夏令时减 1 小时'),'中国夏令时历史区间应给出提示与换算按钮');
const libLinked=renderToStaticMarkup(<Library currentChart={chart}/>);
assert.ok(libLinked.includes('联动当前命盘')&&libLinked.includes('全部卷次')&&libLinked.includes('skeleton-card'),'古籍检索应包含命盘联动、卷次筛选与加载骨架');
const relJoined=renderToStaticMarkup(<Relationship first={chart} goChart={noop}/>);
assert.ok(relJoined.includes('SELECT CHART B')&&relJoined.includes('手动录入 / 修改命盘 B 的出生资料')&&relJoined.includes('rel-famous-grid'),'合盘页应默认折叠B盘手动表单并展示选盘提示与2x2名家格');
const uncertain=renderToStaticMarkup(<ChartPage form={form} setForm={noop} result={{...chart,uncertain:true}} setResult={noop} go={noop} save={noop} saved={[]} openSaved={noop} removeSaved={noop} exportSaved={noop} importSaved={noop} storageError=""/>);
assert.ok(uncertain.includes('出生时间尚未核实'));
const lunar=renderToStaticMarkup(<BirthEditor value={{...form,calendar:'lunar',lunarYear:'2023',lunarMonth:'2',lunarDay:'1',lunarLeap:true,date:'2023-03-22'}} onChange={noop} onSubmit={noop}/>);
for(const label of ['农历年份','农历月份','农历日期','这是闰月','对应公历 2023-03-22'])assert.ok(lunar.includes(label),label);
const approximate=renderToStaticMarkup(<BirthEditor value={{...form,timeApprox:true,correction:'solar',longitude:'151.21',standardOffset:'10',actualOffset:'11',cityName:'海外 / 悉尼'}} onChange={noop} onSubmit={noop}/>);
for(const label of ['按时辰选择','代表时刻','悉尼','出生时实际时区'])assert.ok(approximate.includes(label),label);
const previous={...form,correction:'solar' as const,longitude:'151.21',standardOffset:'10',actualOffset:'11',cityName:'海外 / 悉尼'};
const london=selectBirthCity(previous,'海外 / 伦敦');assert.equal(london.longitude,'-0.13');assert.equal(london.standardOffset,'0');assert.equal(london.actualOffset,'');assert.equal(previous.actualOffset,'11');
const pages=[
 [<Assistant result={chart} goChart={noop}/>, '问盘助手'],
 [<Compare form={form} result={chart} onPick={noop} goChart={noop}/>, '口径对照'],
 [<Library/>, '资料与典籍'],
 [<Relationship first={chart} goChart={noop}/>, '双人合盘'],
 [<Research current={chart}/>, '数据实验室'],
 [<Similar current={chart} goChart={noop}/>, '相似命盘样本'],
 [<Liuren/>, '小六壬'],
] as const;
for(const [page,label] of pages)assert.ok(renderToStaticMarkup(page).includes(label),label);
for(const [page,label] of [
 [<Assistant result={null} goChart={noop}/>, '先有一张命盘'],
 [<Compare form={DEFAULT_FORM} result={null} onPick={noop} goChart={noop}/>, '先填写出生资料'],
 [<Relationship first={null} goChart={noop}/>, '先建立第一张命盘'],
 [<Relationship first={null} saved={[{id:'saved-1',form}]} goChart={noop}/>, '快速选取第一张命盘'],
 [<Relationship first={chart} saved={[{id:'saved-1',form:{...form,name:'保存档案A'}}]} goChart={noop}/>, '保存档案A'],
 [<Similar current={null} goChart={noop}/>, '先建立一张命盘'],
] as const)assert.ok(renderToStaticMarkup(page).includes(label),label);
console.log('UI structure passed: automatic reading, 13 topics, flow choices, lunar form and every workspace page.');
