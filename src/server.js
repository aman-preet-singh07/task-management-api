require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mysql = require('mysql2/promise');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

app.get('/health', async (req, res) => {
  try { await db.query('SELECT 1'); res.json({status:'ok', database:'connected'}); }
  catch (err) { res.status(503).json({status:'error', database:'unavailable'}); }
});

    app.post('/api/users', async (req,res) => {
  const {name,email}=req.body;
  if(!name || !email || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({error:'Valid name and email required'});
  const [r]=await db.execute('INSERT INTO app_users(name,email) VALUES(?,?)',[name,email]);
  res.status(201).json({id:r.insertId});
});
app.get('/api/tasks', async (req,res) => {
  const {status,priority,user_id}=req.query;
  const clauses=[], values=[];
  if(status){clauses.push('status=?');values.push(status);}
  if(priority){clauses.push('priority=?');values.push(priority);}
  if(user_id){clauses.push('user_id=?');values.push(user_id);}
  const sql='SELECT * FROM tasks'+(clauses.length?' WHERE '+clauses.join(' AND '):'')+' ORDER BY due_date IS NULL, due_date ASC, id DESC';
  const [rows]=await db.execute(sql,values); res.json(rows);
});
app.post('/api/tasks', async (req,res) => {
  const {user_id,title,description=null,priority='medium',due_date=null}=req.body;
  if(!user_id || !title || !['low','medium','high'].includes(priority)) return res.status(400).json({error:'user_id, title and valid priority required'});
  const [r]=await db.execute('INSERT INTO tasks(user_id,title,description,priority,due_date) VALUES(?,?,?,?,?)',[user_id,title,description,priority,due_date]);
  res.status(201).json({id:r.insertId,message:'Task created'});
});
app.patch('/api/tasks/:id', async (req,res) => {
  const allowed=['title','description','status','priority','due_date'];
  const fields=allowed.filter(k=>req.body[k]!==undefined);
  if(!fields.length) return res.status(400).json({error:'No editable fields supplied'});
  if(req.body.status && !['todo','in_progress','done'].includes(req.body.status)) return res.status(400).json({error:'Invalid status'});
  if(req.body.priority && !['low','medium','high'].includes(req.body.priority)) return res.status(400).json({error:'Invalid priority'});
  const [r]=await db.execute(`UPDATE tasks SET ${fields.map(k=>`${k}=?`).join(',')} WHERE id=?`,[...fields.map(k=>req.body[k]),req.params.id]);
  if(!r.affectedRows) return res.status(404).json({error:'Task not found'});
  res.json({message:'Task updated'});
});
app.delete('/api/tasks/:id', async (req,res) => {
  const [r]=await db.execute('DELETE FROM tasks WHERE id=?',[req.params.id]);
  if(!r.affectedRows) return res.status(404).json({error:'Task not found'});
  res.status(204).end();
});
app.get('/api/reports/tasks', async (req,res) => {
  const [rows]=await db.query('SELECT status,COUNT(*) AS total FROM tasks GROUP BY status');
  res.json(rows);
});

app.use((req,res) => res.status(404).json({error:'Route not found'}));
app.use((err,req,res,next) => {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({error:'A record with this unique value already exists'});
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({error:'Referenced record does not exist'});
  res.status(500).json({error:'Internal server error'});
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
