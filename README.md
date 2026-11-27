# 03 Task Management Api

Task API with status, priority, due dates, filtering and assignment to users.

## Setup
1. Install Node.js 20+ and MySQL 8+.
2. Create a database:
   ```sql
   CREATE DATABASE 03_task_management_api;
   ```
3. Import `schema.sql` into that database.
4. Copy `.env.example` to `.env` and update your MySQL password.
5. Install dependencies and start:
   ```bash
   npm install
   npm run dev
   ```
6. Test `GET http://localhost:3000/health`.

## API routes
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

## Notes
- Send and receive JSON.
- SQL values are parameterized.
- Do not expose your `.env` file or commit secrets.
- This is a portfolio starter, not a production-ready system. Add authentication, role-based authorization, tests, rate limits, pagination and deployment before real customer use.
