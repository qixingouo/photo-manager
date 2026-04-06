const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

// 确保目录存在
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DATA_FILE = path.join(__dirname, 'data.json');

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// 数据存储
function loadData() {
    if (fs.existsSync(DATA_FILE)) {
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    }
    return { categories: [], photos: [] };
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// 静态文件服务
app.use(express.static('public'));
app.use('/uploads', express.static(UPLOAD_DIR));

// multer 配置
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mime = allowed.test(file.mimetype);
        if (ext && mime) cb(null, true);
        else cb(new Error('只支持 jpeg/jpg/png/gif/webp 格式'));
    }
});

// API: 获取所有分类
app.get('/api/categories', (req, res) => {
    const data = loadData();
    res.json(data.categories);
});

// API: 创建分类
app.post('/api/categories', express.json(), (req, res) => {
    const { name } = req.body;
    if (!name || !name.trim()) {
        return res.status(400).json({ error: '分类名称不能为空' });
    }
    const data = loadData();
    const category = {
        id: uuidv4(),
        name: name.trim(),
        createdAt: new Date().toISOString()
    };
    data.categories.push(category);
    saveData(data);
    res.json(category);
});

// API: 删除分类
app.delete('/api/categories/:id', (req, res) => {
    const data = loadData();
    const idx = data.categories.findIndex(c => c.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: '分类不存在' });
    }
    data.categories.splice(idx, 1);
    // 同时移除该分类下的照片关联（不删除照片文件）
    data.photos.forEach(p => {
        if (p.categoryId === req.params.id) p.categoryId = null;
    });
    saveData(data);
    res.json({ success: true });
});

// API: 获取所有照片
app.get('/api/photos', (req, res) => {
    const data = loadData();
    const { category, search } = req.query;
    
    let photos = data.photos;
    
    if (category && category !== 'all') {
        photos = photos.filter(p => p.categoryId === category);
    }
    
    if (search) {
        const s = search.toLowerCase();
        photos = photos.filter(p => 
            p.name.toLowerCase().includes(s) ||
            (p.description && p.description.toLowerCase().includes(s))
        );
    }
    
    res.json(photos);
});

// API: 上传照片
app.post('/api/photos', upload.single('photo'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '请选择照片' });
    }
    
    const { categoryId, name, description } = req.body;
    const data = loadData();
    
    // 验证分类存在
    if (categoryId && categoryId !== 'null') {
        const cat = data.categories.find(c => c.id === categoryId);
        if (!cat) {
            return res.status(400).json({ error: '分类不存在' });
        }
    }
    
    const photo = {
        id: uuidv4(),
        filename: req.file.filename,
        originalName: req.file.originalname,
        name: name || req.file.originalname,
        description: description || '',
        categoryId: categoryId || null,
        size: req.file.size,
        createdAt: new Date().toISOString()
    };
    
    data.photos.push(photo);
    saveData(data);
    
    res.json(photo);
});

// API: 更新照片信息
app.put('/api/photos/:id', express.json(), (req, res) => {
    const data = loadData();
    const photo = data.photos.find(p => p.id === req.params.id);
    if (!photo) {
        return res.status(404).json({ error: '照片不存在' });
    }
    
    const { name, description, categoryId } = req.body;
    if (name) photo.name = name;
    if (description !== undefined) photo.description = description;
    if (categoryId !== undefined) photo.categoryId = categoryId || null;
    
    saveData(data);
    res.json(photo);
});

// API: 删除照片
app.delete('/api/photos/:id', (req, res) => {
    const data = loadData();
    const idx = data.photos.findIndex(p => p.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ error: '照片不存在' });
    }
    
    const photo = data.photos[idx];
    
    // 删除文件
    const filePath = path.join(UPLOAD_DIR, photo.filename);
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
    
    data.photos.splice(idx, 1);
    saveData(data);
    
    res.json({ success: true });
});

// 错误处理
app.use((err, req, res, next) => {
    console.error(err.message);
    res.status(400).json({ error: err.message });
});

app.listen(PORT, () => {
    console.log(`📷 照片管理系统已启动: http://localhost:${PORT}`);
    console.log(`📁 上传目录: ${UPLOAD_DIR}`);
});
