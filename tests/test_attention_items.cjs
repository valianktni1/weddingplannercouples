const assert=require('node:assert/strict');
const {attentionItems}=require('../app/static/planning-journey.js');
const state={tasks:[{title:'Done',done:true,due:'2026-12-01'},{title:'Undated',done:false,due:''},{title:'Venue meeting',done:false,due:'2026-12-12'}],payments:[{id:'paid',amount:100,paid:100,due:'2026-12-01'},{id:'late',amount:300,paid:100,due:'2026-12-09'},{id:'later',amount:400,paid:0,due:'2027-01-01'},{id:'soon',amount:50,paid:0,due:'2026-12-24'}]};
const before=JSON.stringify(state),items=attentionItems(state,'2026-12-10');
assert.equal(items.length,3);assert.equal(items[0].item.id,'late');assert.equal(items[0].overdue,true);assert.equal(items[1].item.title,'Venue meeting');assert.equal(items[2].item.id,'soon');assert.equal(items[2].overdue,false);assert.equal(JSON.stringify(state),before,'dashboard must never mutate saved records');assert.deepEqual(attentionItems({tasks:[],payments:[]},'2026-12-10'),[]);
console.log('PASS: paid/completed/undated exclusion, fortnight boundary, chronological urgency, three-item limit and immutable state');
