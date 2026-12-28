import React, { useState, useEffect } from 'react';
import { View, Text as T, TextInput, Pressable, ScrollView, Share, Alert, BackHandler, StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SQLite from 'expo-sqlite';
import { Image } from 'expo-image';
import GIFS from './gifs';

const db = SQLite.openDatabaseSync('gym.db');
db.execSync(`
CREATE TABLE IF NOT EXISTS Users(id INTEGER PRIMARY KEY,name TEXT,experience_level TEXT,body_weight TEXT);
INSERT OR IGNORE INTO Users VALUES(1,'','Beginner','');
CREATE TABLE IF NOT EXISTS WorkoutTemplates(id INTEGER PRIMARY KEY,name TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS WorkoutTemplateExercises(id INTEGER PRIMARY KEY,template_id INT,exercise_id TEXT,order_index INT);
CREATE TABLE IF NOT EXISTS WorkoutSessions(id INTEGER PRIMARY KEY,template_id INT,date TEXT,started_at TEXT,completed_at TEXT);
CREATE TABLE IF NOT EXISTS WorkoutSets(id INTEGER PRIMARY KEY,session_id INT,exercise_id TEXT,set_number INT,weight REAL,reps INT,completed INT);
`);
const all = (q, ...a) => db.getAllSync(q, a), one = (q, ...a) => db.getFirstSync(q, a), run = (q, ...a) => db.runSync(q, a);

// movement: [primary muscle, secondary, steps, common mistake]
const P = {
 press: ['Pectorals', 'Front delts, triceps', 'Set shoulder blades back and down.\nLower with control to chest level.\nPress up without bouncing.', 'Flared elbows, bouncing the weight'],
 fly: ['Pectorals', 'Front delts', 'Keep a soft elbow bend.\nOpen arms until the chest stretches.\nBring hands together in an arc.', 'Turning it into a press, over-stretching'],
 vpull: ['Lats', 'Biceps, rhomboids', 'Start with arms long.\nPull elbows down to your sides.\nReturn slowly.', 'Swinging, shrugging'],
 row: ['Mid back, lats', 'Biceps, rear delts', 'Brace with a neutral spine.\nPull elbows back.\nSqueeze, then lower slowly.', 'Rounding the back, jerking'],
 hinge: ['Hamstrings, glutes, erectors', 'Lats, traps', 'Brace with a flat back.\nPush hips back.\nDrive hips forward to stand.', 'Rounded back, weight drifting away'],
 ohp: ['Front delts', 'Side delts, triceps', 'Brace abs and glutes.\nPress overhead.\nLower to shoulder height.', 'Arching the lower back'],
 lateral: ['Side delts', 'Traps', 'Lead with the elbows.\nRaise to shoulder height.\nLower slowly.', 'Swinging, shrugging'],
 front: ['Front delts', 'Upper chest', 'Stand tall.\nRaise to shoulder height.\nLower slowly.', 'Leaning back'],
 rear: ['Rear delts', 'Rhomboids, traps, rotator cuff', 'Set your torso.\nMove arms out and back.\nPause, then return.', 'Going too heavy'],
 curl: ['Biceps', 'Brachialis, forearms', 'Keep elbows still.\nCurl up.\nLower fully.', 'Swinging hips, moving elbows'],
 neutral: ['Brachialis, brachioradialis', 'Biceps', 'Use a neutral or overhand grip.\nCurl with elbows still.\nLower slowly.', 'Using momentum'],
 ext: ['Triceps (lateral, medial)', 'Long head', 'Pin elbows in place.\nStraighten arms.\nReturn with control.', 'Elbows flaring or drifting'],
 oh: ['Triceps (long head)', 'Lateral, medial heads', 'Keep upper arms still.\nBend elbows to stretch.\nExtend fully.', 'Elbows flaring, arching'],
 dip: ['Triceps, lower chest', 'Front delts', 'Support yourself on straight arms.\nLower until elbows reach about 90°.\nPress up.', 'Dropping too deep, shrugging'],
 squat: ['Quadriceps', 'Glutes, core', 'Brace and plant your feet.\nBend knees and hips.\nDrive up through the whole foot.', 'Knees caving, heels lifting'],
 knee: ['Quadriceps', 'None', 'Align knees with the pivot.\nExtend the legs.\nLower slowly.', 'Kicking the weight'],
 legcurl: ['Hamstrings', 'Calves', 'Fix your hips.\nBend the knees.\nReturn slowly.', 'Hips lifting'],
 glute: ['Glutes', 'Hamstrings', 'Brace your core.\nExtend the hips.\nSqueeze, then return.', 'Arching the lower back'],
 calf: ['Gastrocnemius, soleus', 'None', 'Lower heels to a stretch.\nRise high.\nPause, then lower.', 'Bouncing, half reps'],
 abs: ['Rectus abdominis', 'Hip flexors, obliques', 'Exhale.\nCurl the pelvis or ribs.\nReturn slowly.', 'Pulling the neck, swinging'],
 obliques: ['Obliques', 'Rectus abdominis', 'Brace.\nRotate from the ribs.\nAlternate with control.', 'Moving only the arms'],
 core: ['Deep core', 'Abs, shoulders', 'Brace and squeeze glutes.\nHold a straight line.\nKeep breathing.', 'Sagging hips'],
 wrist: ['Wrist flexors / extensors', 'Grip', 'Support the forearms.\nMove only the wrists.\nLower slowly.', 'Too much weight'],
 grip: ['Grip', 'Forearms, traps', 'Grip firmly.\nHold with shoulders set.\nStop before form breaks. Log seconds as reps.', 'Shrugging, holding your breath'],
};
// name,equipment,movement,compound(1)
const DATA = {
 Chest: 'Barbell Bench Press,B,press,1;Incline Barbell Bench Press,B,press,1;Decline Bench Press,B,press,1;Dumbbell Bench Press,D,press,1;Incline Dumbbell Press,D,press,1;Dumbbell Fly,D,fly;Cable Chest Fly,C,fly;Incline Cable Fly,C,fly;Pec Deck Fly,M,fly;Chest Dips,W,dip,1;Push-Ups,W,press,1;Machine Chest Press,M,press,1',
 Back: 'Pull-Ups,W,vpull,1;Chin-Ups,W,vpull,1;Lat Pulldown,C,vpull,1;Close-Grip Lat Pulldown,C,vpull,1;Barbell Bent-Over Row,B,row,1;Seated Cable Row,C,row,1;One-Arm Dumbbell Row,D,row,1;T-Bar Row,B,row,1;Chest-Supported Row,D,row,1;Machine Row,M,row,1;Straight-Arm Pulldown,C,vpull;Deadlift,B,hinge,1;Rack Pull,B,hinge,1;Face Pull,C,rear;Back Extensions,W,hinge',
 Shoulders: 'Barbell Overhead Press,B,ohp,1;Dumbbell Shoulder Press,D,ohp,1;Arnold Press,D,ohp,1;Dumbbell Lateral Raise,D,lateral;Cable Lateral Raise,C,lateral;Machine Lateral Raise,M,lateral;Front Dumbbell Raise,D,front;Cable Front Raise,C,front;Reverse Pec Deck Fly,M,rear;Bent-Over Rear Delt Fly,D,rear;Face Pull,C,rear;Upright Row,B,lateral,1;Machine Shoulder Press,M,ohp,1',
 Biceps: 'Barbell Biceps Curl,B,curl;EZ-Bar Curl,B,curl;Alternating Dumbbell Curl,D,curl;Hammer Curl,D,neutral;Incline Dumbbell Curl,D,curl;Preacher Curl,B,curl;Concentration Curl,D,curl;Cable Biceps Curl,C,curl;Bayesian Cable Curl,C,curl;Spider Curl,D,curl;Reverse Curl,B,neutral;Machine Biceps Curl,M,curl',
 Triceps: 'Cable Triceps Pushdown,C,ext;Rope Pushdown,C,ext;Straight-Bar Pushdown,C,ext;Overhead Cable Triceps Extension,C,oh;Overhead Dumbbell Extension,D,oh;EZ-Bar Skull Crusher,B,oh;Lying Triceps Extension,D,oh;Close-Grip Bench Press,B,dip,1;Bench Dips,W,dip,1;Triceps Kickback,D,ext;Single-Arm Cable Extension,C,ext;Assisted Triceps Dips,M,dip,1',
 Legs: 'Barbell Back Squat,B,squat,1;Front Squat,B,squat,1;Leg Press,M,squat,1;Hack Squat,M,squat,1;Leg Extension,M,knee;Bulgarian Split Squat,D,squat,1;Walking Lunges,D,squat,1;Goblet Squat,D,squat,1;Smith Machine Squat,M,squat,1;Romanian Deadlift,B,hinge,1;Stiff-Leg Deadlift,B,hinge,1;Lying Leg Curl,M,legcurl;Seated Leg Curl,M,legcurl;Standing Leg Curl,M,legcurl;Good Morning,B,hinge,1;Nordic Hamstring Curl,W,legcurl;Barbell Hip Thrust,B,glute,1;Glute Bridge,W,glute;Cable Kickback,C,glute;Sumo Squat,D,glute,1;Step-Ups,D,glute,1;Hip Abduction Machine,M,glute;Standing Calf Raise,M,calf;Seated Calf Raise,M,calf;Leg Press Calf Raise,M,calf;Single-Leg Calf Raise,W,calf;Donkey Calf Raise,M,calf',
 Abs: 'Crunches,W,abs;Cable Crunches,C,abs;Reverse Crunches,W,abs;Hanging Leg Raises,W,abs;Captain\'s Chair Leg Raises,M,abs;Decline Sit-Ups,W,abs;Plank,W,core;Side Plank,W,obliques;Bicycle Crunches,W,obliques;Russian Twists,W,obliques;Ab Wheel Rollouts,W,core,1;Mountain Climbers,W,core,1',
 Forearms: 'Wrist Curls,D,wrist;Reverse Wrist Curls,D,wrist;Reverse Barbell Curl,B,neutral;Hammer Curl,D,neutral;Farmer\'s Walk,D,grip,1;Dumbbell Holds,D,grip;Plate Pinch Holds,P,grip;Wrist Roller,P,wrist;Dead Hangs,W,grip',
};
const EQ = { B: 'Barbell', D: 'Dumbbell', C: 'Cable', M: 'Machine', W: 'Bodyweight', P: 'Plate' };
const G = Object.fromEntries(Object.entries(DATA).map(([g, s]) => [g, s.split(';').map(x => { const [name, e, m, c] = x.split(','); return { name, group: g, eq: EQ[e], m, type: c ? 'Compound' : 'Isolation' }; })]));
const EX = Object.values(G).flat();
const find = n => EX.find(e => e.name === n);

const A = '#a970ff';
const slug = n => n.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-');
const Gif = ({ n, style }) => GIFS[slug(n)]
  ? <Image source={GIFS[slug(n)]} contentFit="contain" style={[{ borderRadius: 10 }, style]} />
  : <View style={[{ borderRadius: 10, backgroundColor: '#201e2a', alignItems: 'center', justifyContent: 'center' }, style]}><Text style={{ color: '#9a97a8', fontSize: 10, textAlign: 'center' }}>No GIF yet</Text></View>;
const Text = p => <T {...p} style={[{ color: '#fff', fontSize: 16, fontWeight: '700' }, p.style]} />;
const Sub = p => <Text style={{ color: '#9a97a8', fontSize: 13 }}>{p.children}</Text>;
const H = p => <Text style={{ fontSize: 20, fontWeight: '700', marginVertical: 10 }}>{p.children}</Text>;
const card = { backgroundColor: '#15141c', borderRadius: 16, padding: 14, marginBottom: 10 };
const Card = ({ on, style, children }) => <Pressable onPress={on} style={[card, style]}>{children}</Pressable>;
const Btn = ({ t, on, ghost }) => <Pressable onPress={on} style={{ backgroundColor: ghost ? '#201e2a' : A, borderRadius: 14, padding: 14, alignItems: 'center', marginVertical: 6 }}><Text style={{ fontWeight: '700', color: ghost ? '#fff' : '#120a1f' }}>{t}</Text></Pressable>;
const Input = p => <TextInput placeholderTextColor="#6f6c7d" {...p} style={[{ backgroundColor: '#201e2a', color: '#fff', borderRadius: 12, padding: 10, marginVertical: 4 }, p.style]} />;
db.execSync(`CREATE TABLE IF NOT EXISTS DayMuscles(day INT,muscle TEXT,PRIMARY KEY(day,muscle));
CREATE TABLE IF NOT EXISTS DayExercises(day INT,muscle TEXT,exercise TEXT,PRIMARY KEY(day,muscle,exercise));`);
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const today = () => one("SELECT date('now','localtime') d").d;
const muscles = day => all('SELECT muscle FROM DayMuscles WHERE day=? ORDER BY rowid', day).map(x => x.muscle);
const chosen = (day, m) => all('SELECT exercise FROM DayExercises WHERE day=? AND muscle=? ORDER BY rowid', day, m).map(x => x.exercise);
// sets from the latest date before today, or from today itself
const logged = (name, isToday) => all(`SELECT s.weight,s.reps,w.date FROM WorkoutSets s JOIN WorkoutSessions w ON w.id=s.session_id WHERE s.exercise_id=?1 AND w.date=(SELECT MAX(w2.date) FROM WorkoutSets s2 JOIN WorkoutSessions w2 ON w2.id=s2.session_id WHERE s2.exercise_id=?1 AND w2.date${isToday ? '=' : '<'}?2) ORDER BY w.id,s.set_number`, name, today());
const short = s => s.map(x => `${x.weight}×${x.reps}`).join(', ');

function Week({ go }) {
  const now = (new Date().getDay() + 6) % 7;
  return <><H>MY WEEK</H>{DAYS.map((d, i) => <Card key={d} on={() => go('day', { day: i })} style={{ borderWidth: 2, borderColor: i === now ? A : 'transparent' }}>
    <Text style={{ fontSize: 19 }}>{d}{i === now ? '  • Today' : ''}</Text><Sub>{muscles(i).join(' + ') || 'Tap to add muscles'}</Sub></Card>)}</>;
}

function Day({ day, go }) {
  const [, tick] = useState(0), list = muscles(day);
  const toggle = m => {
    if (list.includes(m)) { run('DELETE FROM DayMuscles WHERE day=? AND muscle=?', day, m); run('DELETE FROM DayExercises WHERE day=? AND muscle=?', day, m); }
    else run('INSERT INTO DayMuscles VALUES(?,?)', day, m);
    tick(x => x + 1);
  };
  return <><H>{DAYS[day]}</H><Sub>Tap a muscle to add or remove it</Sub>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>{Object.keys(G).map(m => <Pressable key={m} onPress={() => toggle(m)} style={{ padding: 12, borderRadius: 12, backgroundColor: list.includes(m) ? A : '#201e2a' }}><Text>{list.includes(m) ? '✓ ' : '+ '}{m}</Text></Pressable>)}</View>
    {list.map(m => <View key={m}><H>{m}</H>
      {chosen(day, m).map(n => { const p = logged(n); return <Card key={n} on={() => go('detail', { name: n })}><Text>{n}  ›</Text><Sub>{p.length ? `Last ${p[0].date}: ${short(p)}` : 'No previous record'}</Sub></Card>; })}
      <Btn ghost t={`+ ${m} exercises`} on={() => go('pick', { day, muscle: m })} /></View>)}</>;
}

function Pick({ day, muscle, go }) {
  const [, tick] = useState(0), mine = chosen(day, muscle);
  const toggle = n => { run(mine.includes(n) ? 'DELETE FROM DayExercises WHERE day=? AND muscle=? AND exercise=?' : 'INSERT INTO DayExercises VALUES(?,?,?)', day, muscle, n); tick(x => x + 1); };
  return <><H>{muscle}</H><Sub>+ adds to {DAYS[day]}. Tap a name to log sets.</Sub>
    {G[muscle].map(e => <Card key={e.name} on={() => go('detail', { name: e.name })} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {GIFS[slug(e.name)] && <Gif n={e.name} style={{ width: 52, height: 52, marginRight: 10 }} />}
      <Text style={{ flex: 1 }}>{e.name}</Text>
      <Pressable onPress={() => toggle(e.name)} style={{ padding: 8 }}><Text style={{ color: A, fontSize: 26 }}>{mine.includes(e.name) ? '✓' : '+'}</Text></Pressable></Card>)}</>;
}

function Detail({ name }) {
  const prev = logged(name), blank = { w: '', r: '' };
  const [now, setNow] = useState(() => { const t = logged(name, true); return t.length ? t.map(x => ({ w: String(x.weight), r: String(x.reps) })) : (prev.length ? prev : [1]).map(() => blank); });
  const edit = (i, k, v) => setNow(now.map((s, j) => j === i ? { ...s, [k]: v.replace(',', '.') } : s));
  const save = () => {
    const ok = now.filter(s => Number(s.r) > 0 && Number(s.w || 0) >= 0);
    if (!ok.length) return Alert.alert('Enter reps for at least one set');
    db.withTransactionSync(() => {
      // saving again on the same day replaces only today's entry
      run('DELETE FROM WorkoutSets WHERE exercise_id=? AND session_id IN (SELECT id FROM WorkoutSessions WHERE date=?)', name, today());
      const id = run("INSERT INTO WorkoutSessions(date,completed_at) VALUES(?,datetime('now','localtime'))", today()).lastInsertRowId;
      ok.forEach((s, i) => run('INSERT INTO WorkoutSets(session_id,exercise_id,set_number,weight,reps,completed) VALUES(?,?,?,?,?,1)', id, name, i + 1, Number(s.w) || 0, Math.round(Number(s.r))));
    });
    Alert.alert('Saved');
  };
  return <><H>{name}</H>{GIFS[slug(name)] && <Gif n={name} style={{ height: 200, marginBottom: 10 }} />}
    <Card><Text style={{ color: A }}>Last time {prev[0]?.date}</Text>{prev.length ? prev.map((p, i) => <Text key={i}>Set {i + 1}:  {p.weight} kg × {p.reps}</Text>) : <Sub>No previous record</Sub>}</Card>
    <Card><Text style={{ color: A }}>Today</Text>{now.map((s, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ width: 48 }}>Set {i + 1}</Text>
      <Input style={{ flex: 1 }} keyboardType="decimal-pad" placeholder="kg" value={s.w} onChangeText={v => edit(i, 'w', v)} />
      <Input style={{ flex: 1 }} keyboardType="number-pad" placeholder="reps" value={s.r} onChangeText={v => edit(i, 'r', v)} />
      <Pressable onPress={() => setNow(now.filter((_, j) => j !== i))} style={{ padding: 8 }}><Text>✕</Text></Pressable></View>)}
      <Btn ghost t="+ Add set" on={() => setNow([...now, blank])} /></Card>
    <Btn t="Save" on={save} /></>;
}

function Progress() {
  const [back, setBack] = useState(0);
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - back);
  const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const rows = all('SELECT w.date,COUNT(*) sets,TOTAL(s.weight*s.reps) kg FROM WorkoutSets s JOIN WorkoutSessions w ON w.id=s.session_id WHERE w.date LIKE ? GROUP BY w.date ORDER BY w.date', month + '%');
  const max = Math.max(1, ...rows.map(r => r.kg));
  const backup = () => Share.share({ message: JSON.stringify(Object.fromEntries(['DayMuscles', 'DayExercises', 'WorkoutSessions', 'WorkoutSets'].map(t => [t, all(`SELECT * FROM ${t}`)]))) });
  return <><H>PROGRESS</H>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Btn ghost t="‹" on={() => setBack(back + 1)} /><Text>{month}</Text><Btn ghost t="›" on={() => setBack(Math.max(0, back - 1))} /></View>
    <Card><Text>{rows.length} days · {rows.reduce((a, r) => a + r.sets, 0)} sets · {Math.round(rows.reduce((a, r) => a + r.kg, 0))} kg lifted</Text></Card>
    {rows.length ? rows.map(r => <View key={r.date} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
      <Text style={{ width: 28 }}>{r.date.slice(8)}</Text><View style={{ flex: 1 }}><View style={{ height: 18, borderRadius: 6, backgroundColor: A, width: `${Math.max(2, 100 * r.kg / max)}%` }} /></View>
      <Sub>{Math.round(r.kg)} kg</Sub></View>) : <Sub>No workouts this month</Sub>}
    <Btn ghost t="Export backup" on={backup} /></>;
}

export default function App() {
  const [stack, setStack] = useState([{ s: 'week' }]);
  const top = stack[stack.length - 1];
  const go = (s, p) => setStack([...stack, { s, ...p }]);
  useEffect(() => BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length < 2) return false; setStack(stack.slice(0, -1)); return true; }).remove, [stack]);
  const Screen = { week: Week, day: Day, pick: Pick, detail: Detail, progress: Progress }[top.s];
  return <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
    <StatusBar barStyle="light-content" />
    <ScrollView key={stack.length + top.s} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}><Screen {...top} go={go} /></ScrollView>
    <View style={{ flexDirection: 'row' }}>{[['week', 'MY WEEK'], ['progress', 'PROGRESS']].map(([s, l]) => <Pressable key={s} onPress={() => setStack([{ s }])} style={{ flex: 1, padding: 16, alignItems: 'center' }}><Text style={{ color: stack[0].s === s ? A : '#9a97a8' }}>{l}</Text></Pressable>)}</View>
  </SafeAreaView></SafeAreaProvider>;
}
