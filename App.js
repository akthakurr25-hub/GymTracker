import React, { useState, useEffect } from 'react';
import { View, Text as T, TextInput, Pressable, ScrollView, Share, Alert, BackHandler, StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SQLite from 'expo-sqlite';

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
const Text = p => <T {...p} style={[{ color: '#fff', fontSize: 15 }, p.style]} />;
const Sub = p => <Text style={{ color: '#9a97a8', fontSize: 13 }}>{p.children}</Text>;
const H = p => <Text style={{ fontSize: 20, fontWeight: '700', marginVertical: 10 }}>{p.children}</Text>;
const card = { backgroundColor: '#15141c', borderRadius: 16, padding: 14, marginBottom: 10 };
const Card = ({ on, style, children }) => <Pressable onPress={on} style={[card, style]}>{children}</Pressable>;
const Btn = ({ t, on, ghost }) => <Pressable onPress={on} style={{ backgroundColor: ghost ? '#201e2a' : A, borderRadius: 14, padding: 14, alignItems: 'center', marginVertical: 6 }}><Text style={{ fontWeight: '700', color: ghost ? '#fff' : '#120a1f' }}>{t}</Text></Pressable>;
const Input = p => <TextInput placeholderTextColor="#6f6c7d" {...p} style={[{ backgroundColor: '#201e2a', color: '#fff', borderRadius: 12, padding: 10, marginVertical: 4 }, p.style]} />;
const Row = ({ e, on, right }) => <Card on={on} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>{e.name}</Text><Sub>{P[e.m][0]} · {e.eq}</Sub></View>{right || <Text style={{ color: A, fontSize: 24 }}>›</Text>}</Card>;

const sets = n => all('SELECT s.weight,s.reps,w.completed_at d,w.id FROM WorkoutSets s JOIN WorkoutSessions w ON w.id=s.session_id WHERE s.exercise_id=? ORDER BY w.id,s.set_number', n);
const lastSets = n => all('SELECT weight,reps FROM WorkoutSets WHERE exercise_id=?1 AND session_id=(SELECT MAX(session_id) FROM WorkoutSets WHERE exercise_id=?1) ORDER BY set_number', n);

function Detail({ name, tid }) {
  const e = find(name), [, sec, steps, bad] = P[e.m];
  const [prev, setPrev] = useState(() => lastSets(name));
  const blank = { w: '', r: '' };
  const [now, setNow] = useState(() => prev.length ? prev.map(p => ({ w: String(p.weight), r: String(p.reps) })) : [blank]);
  const edit = (i, k, v) => setNow(now.map((s, j) => j === i ? { ...s, [k]: v.replace(',', '.') } : s));
  const save = () => {
    const ok = now.filter(s => Number(s.r) > 0 && Number(s.w || 0) >= 0);
    if (!ok.length) return Alert.alert('Enter reps for at least one set');
    db.withTransactionSync(() => {
      const id = run("INSERT INTO WorkoutSessions(template_id,date,started_at,completed_at) VALUES(?,date('now','localtime'),datetime('now','localtime'),datetime('now','localtime'))", tid ?? null).lastInsertRowId;
      ok.forEach((s, i) => run('INSERT INTO WorkoutSets(session_id,exercise_id,set_number,weight,reps,completed) VALUES(?,?,?,?,?,1)', id, name, i + 1, Number(s.w) || 0, Math.round(Number(s.r))));
    });
    setPrev(lastSets(name));
    Alert.alert('Workout saved');
  };
  return <>
    <H>{name}</H>
    <Card><Text style={{ color: A, fontWeight: '700' }}>Previous workout</Text>
      {prev.length ? prev.map((p, i) => <Text key={i}>Set {i + 1}:  {p.weight} kg × {p.reps}</Text>) : <Sub>No previous record</Sub>}</Card>
    <Card><Text style={{ color: A, fontWeight: '700' }}>Today's workout</Text>
      {now.map((s, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 70 }}><Text>Set {i + 1}</Text><Sub>{prev[i] ? `was ${prev[i].weight} kg` : '—'}</Sub></View>
        <Input style={{ flex: 1 }} keyboardType="decimal-pad" placeholder="kg" value={s.w} onChangeText={v => edit(i, 'w', v)} />
        <Input style={{ flex: 1 }} keyboardType="number-pad" placeholder="reps" value={s.r} onChangeText={v => edit(i, 'r', v)} />
        <Text onPress={() => setNow(now.filter((_, j) => j !== i))} style={{ padding: 8 }}>✕</Text>
      </View>)}
      <Btn ghost t="+ Add set" on={() => setNow([...now, blank])} /></Card>
    <Btn t="Save workout" on={save} />
    <Card><Sub>{e.type} · {e.eq} · {e.group}</Sub><Text>Primary: {P[e.m][0]}{'\n'}Secondary: {sec}</Text>
      <H>How to do it</H><Text>{steps}</Text><H>Avoid</H><Text>{bad}</Text></Card>
  </>;
}

function Routines({ go, id }) {
  const [, tick] = useState(0), redo = () => tick(x => x + 1);
  const [name, setName] = useState(''), [q, setQ] = useState('');
  if (!id) return <><H>My routines</H>
    <Input placeholder="New routine name" value={name} onChangeText={setName} />
    <Btn t="Create routine" on={() => name.trim() && go('routines', { id: run('INSERT INTO WorkoutTemplates(name) VALUES(?)', name.trim()).lastInsertRowId })} />
    {all('SELECT * FROM WorkoutTemplates ORDER BY id').map(t => <Card key={t.id} on={() => go('routines', { id: t.id })}><Text>{t.name}</Text></Card>)}</>;
  const list = all('SELECT * FROM WorkoutTemplateExercises WHERE template_id=? ORDER BY order_index,id', id);
  const up = i => { if (i) { const a = [...list]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; a.forEach((x, j) => run('UPDATE WorkoutTemplateExercises SET order_index=? WHERE id=?', j, x.id)); redo(); } };
  return <><H>{one('SELECT name FROM WorkoutTemplates WHERE id=?', id)?.name}</H>
    {list.map((x, i) => <Row key={x.id} e={find(x.exercise_id)} on={() => go('detail', { name: x.exercise_id, tid: id })} right={<View style={{ flexDirection: 'row' }}>
      <Text onPress={() => up(i)} style={{ padding: 10 }}>↑</Text>
      <Text onPress={() => { run('DELETE FROM WorkoutTemplateExercises WHERE id=?', x.id); redo(); }} style={{ padding: 10 }}>✕</Text></View>} />)}
    <Input placeholder="Add exercise: search name or muscle group" value={q} onChangeText={setQ} />
    {q ? EX.filter(e => (e.name + e.group).toLowerCase().includes(q.toLowerCase())).map(e => <Row key={e.group + e.name} e={e} right={<Text style={{ color: A }}>Add</Text>} on={() => { run('INSERT INTO WorkoutTemplateExercises(template_id,exercise_id,order_index) VALUES(?,?,?)', id, e.name, list.length); setQ(''); }} />) : null}
  </>;
}

function Exercises({ go, group }) {
  const [q, setQ] = useState('');
  const list = q ? EX.filter(e => e.name.toLowerCase().includes(q.toLowerCase())) : G[group];
  return <><H>{group || 'Exercises'}</H><Input placeholder="Search exercises..." value={q} onChangeText={setQ} />
    {list ? list.map(e => <Row key={e.group + e.name} e={e} on={() => go('detail', { name: e.name })} />)
      : Object.keys(G).map(g => <Card key={g} on={() => go('exercises', { group: g })}><Text>{g}</Text><Sub>{G[g].length} exercises</Sub></Card>)}</>;
}

function Progress() {
  const names = all('SELECT DISTINCT exercise_id n FROM WorkoutSets').map(x => x.n);
  const [pick, setPick] = useState(names[0]), [key, setKey] = useState('weight');
  if (!pick) return <><H>Progress</H><Sub>Save a workout to see your progress.</Sub></>;
  const rows = sets(pick), by = {};
  rows.forEach(r => (by[r.id] = by[r.id] || []).push(r));
  const hist = Object.values(by), pts = hist.slice(-8).map(s => Math.max(...s.map(x => x[key]))), max = Math.max(...pts, 1);
  return <><H>Progress</H>
    <ScrollView horizontal>{names.map(n => <Card key={n} on={() => setPick(n)} style={{ marginRight: 8, borderWidth: 1, borderColor: n === pick ? A : 'transparent' }}><Text>{n}</Text></Card>)}</ScrollView>
    <View style={{ flexDirection: 'row', gap: 8 }}>{['weight', 'reps'].map(k => <View key={k} style={{ flex: 1 }}><Btn ghost={k !== key} t={k === 'weight' ? 'Weight' : 'Reps'} on={() => setKey(k)} /></View>)}</View>
    <Card style={{ flexDirection: 'row', height: 180, alignItems: 'flex-end', gap: 6 }}>{pts.map((v, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Sub>{v}</Sub><View style={{ width: '70%', height: 120 * v / max, backgroundColor: A, borderRadius: 6 }} /></View>)}</Card>
    <Card><Sub>Best weight</Sub><H>🏆 {Math.max(...rows.map(r => r.weight))} kg</H></Card>
    {hist.reverse().map(s => <Card key={s[0].id}><Sub>{s[0].d}</Sub><Text>{s.map(x => `${x.weight} kg × ${x.reps}`).join('\n')}</Text></Card>)}</>;
}

function Profile() {
  const [u, setU] = useState(() => one('SELECT * FROM Users WHERE id=1'));
  const set = (k, v) => { setU({ ...u, [k]: v }); run(`UPDATE Users SET ${k}=? WHERE id=1`, v); };
  const backup = () => Share.share({ message: JSON.stringify(Object.fromEntries(['Users', 'WorkoutTemplates', 'WorkoutTemplateExercises', 'WorkoutSessions', 'WorkoutSets'].map(t => [t, all(`SELECT * FROM ${t}`)]))) });
  return <><H>Profile</H>
    <Sub>Name</Sub><Input value={u.name} onChangeText={v => set('name', v)} />
    <Sub>Experience level</Sub><Input value={u.experience_level} onChangeText={v => set('experience_level', v)} />
    <Sub>Body weight (kg)</Sub><Input keyboardType="decimal-pad" value={u.body_weight} onChangeText={v => set('body_weight', v)} />
    <Btn t="Export backup" on={backup} /></>;
}

function Home({ go }) {
  const name = one('SELECT name FROM Users WHERE id=1').name;
  const t = one('SELECT * FROM WorkoutTemplates WHERE id=(SELECT template_id FROM WorkoutSessions WHERE template_id IS NOT NULL ORDER BY id DESC LIMIT 1)') || one('SELECT * FROM WorkoutTemplates ORDER BY id');
  const days = one('SELECT COUNT(DISTINCT date) n FROM WorkoutSessions').n, vol = one('SELECT TOTAL(weight*reps) n FROM WorkoutSets').n;
  return <><H>Hello{name ? ', ' + name : ''} 👋</H><Sub>Let's hit the gym!</Sub>
    <Card on={() => go('routines', { id: t?.id })} style={{ backgroundColor: '#35215c', marginTop: 12, padding: 20 }}><Sub>Today's workout</Sub><H>{t ? t.name : 'Create a routine'}</H><Text style={{ color: A }}>Start workout ›</Text></Card>
    <Btn ghost t="My routines" on={() => go('routines')} />
    <H>Muscle groups</H>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>{Object.keys(G).map(g => <Card key={g} on={() => go('exercises', { group: g })} style={{ width: '48%', alignItems: 'center' }}><Text>{g}</Text></Card>)}</View>
    <Card><Text>{days} workout days · {Math.round(vol)} kg total volume</Text></Card></>;
}

export default function App() {
  const [stack, setStack] = useState([{ s: 'home' }]);
  const top = stack[stack.length - 1];
  const go = (s, p) => setStack([...stack, { s, ...p }]);
  useEffect(() => BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length < 2) return false; setStack(stack.slice(0, -1)); return true; }).remove, [stack]);
  const Screen = { home: Home, exercises: Exercises, detail: Detail, routines: Routines, progress: Progress, profile: Profile }[top.s];
  return <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: '#09080d' }}>
    <StatusBar barStyle="light-content" />
    <ScrollView key={stack.length + top.s + (top.group || '')} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}><Screen {...top} go={go} /></ScrollView>
    <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: '#201e2a' }}>{['home', 'exercises', 'progress', 'profile'].map(s => <Pressable key={s} onPress={() => setStack([{ s }])} style={{ flex: 1, padding: 14, alignItems: 'center' }}><Text style={{ color: stack[0].s === s ? A : '#9a97a8', textTransform: 'capitalize', fontSize: 13 }}>{s}</Text></Pressable>)}</View>
  </SafeAreaView></SafeAreaProvider>;
}
