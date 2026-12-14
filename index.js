const path = require('path');
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// DB 주소는 코드에 쓰지 않고 환경변수에서 읽는다
let clientPromise;
async function getCollection() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI 환경변수가 없습니다');
  // 한 번 만든 연결을 재사용 (실패하면 다음 요청에서 다시 시도)
  clientPromise ??= new MongoClient(process.env.MONGODB_URI).connect().catch((err) => {
    clientPromise = undefined;
    throw err;
  });
  const client = await clientPromise;
  return client.db('diarydb').collection('diaries');
}

// 입력값 검사
function readDiary(body = {}) {
  const { date, title, content } = body;
  const ok = [date, title, content].every((v) => typeof v === 'string' && v.trim());
  return ok ? { date, title: title.trim(), content: content.trim() } : null;
}

// :id 형식 검사
app.param('id', (req, res, next, id) => {
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: '잘못된 id입니다' });
  next();
});

// Read: 목록
app.get('/api/diaries', async (req, res) => {
  const diaries = await getCollection();
  res.json(await diaries.find().sort({ date: -1, _id: -1 }).toArray());
});

// Create: 쓰기
app.post('/api/diaries', async (req, res) => {
  const diary = readDiary(req.body);
  if (!diary) return res.status(400).json({ message: '모든 항목을 입력하세요' });
  const diaries = await getCollection();
  const result = await diaries.insertOne({ ...diary, createdAt: new Date() });
  res.status(201).json({ _id: result.insertedId });
});

// Update: 수정
app.put('/api/diaries/:id', async (req, res) => {
  const diary = readDiary(req.body);
  if (!diary) return res.status(400).json({ message: '모든 항목을 입력하세요' });
  const diaries = await getCollection();
  const result = await diaries.updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: { ...diary, updatedAt: new Date() } }
  );
  if (!result.matchedCount) return res.status(404).json({ message: '일기가 없습니다' });
  res.json({ message: '수정했습니다' });
});

// Delete: 삭제
app.delete('/api/diaries/:id', async (req, res) => {
  const diaries = await getCollection();
  const result = await diaries.deleteOne({ _id: new ObjectId(req.params.id) });
  if (!result.deletedCount) return res.status(404).json({ message: '일기가 없습니다' });
  res.json({ message: '삭제했습니다' });
});

// 공통 오류 처리
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: '서버 오류가 발생했습니다' });
});

// 내 컴퓨터에서 직접 실행할 때만 포트를 연다 (Vercel은 app을 가져다 씀)
if (require.main === module) {
  app.listen(3000, () => console.log('http://localhost:3000'));
}
module.exports = app;
