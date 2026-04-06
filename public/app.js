// API 基础路径
const API = '';

// 状态
let categories = [];
let photos = [];

// DOM 加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    loadCategories();
    loadPhotos();
    
    // 搜索防抖
    let searchTimeout;
    document.getElementById('searchInput').addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(loadPhotos, 300);
    });
    
    // 上传表单
    document.getElementById('uploadForm').addEventListener('submit', handleUpload);
});

// 加载分类
async function loadCategories() {
    try {
        const res = await fetch(`${API}/api/categories`);
        categories = await res.json();
        renderCategories();
        updateCategorySelects();
    } catch (err) {
        console.error('加载分类失败:', err);
    }
}

// 加载照片
async function loadPhotos() {
    const category = document.getElementById('filterCategory').value;
    const search = document.getElementById('searchInput').value;
    
    let url = `${API}/api/photos?`;
    if (category && category !== 'all') url += `category=${category}&`;
    if (search) url += `search=${encodeURIComponent(search)}&`;
    
    try {
        const res = await fetch(url);
        photos = await res.json();
        renderPhotos();
    } catch (err) {
        console.error('加载照片失败:', err);
    }
}

// 渲染分类列表
function renderCategories() {
    const container = document.getElementById('categoryList');
    
    if (categories.length === 0) {
        container.innerHTML = '<p style="color:#999;font-size:14px;">暂无分类</p>';
        return;
    }
    
    container.innerHTML = categories.map(cat => {
        const count = photos.filter(p => p.categoryId === cat.id).length;
        return `
            <div class="category-tag">
                <span>${cat.name}</span>
                <span class="count">${count}</span>
                <button class="btn-danger" onclick="deleteCategory('${cat.id}')" title="删除">×</button>
            </div>
        `;
    }).join('');
}

// 更新分类选择器
function updateCategorySelects() {
    const uploadSelect = document.getElementById('categorySelect');
    const filterSelect = document.getElementById('filterCategory');
    
    const options = categories.map(cat => 
        `<option value="${cat.id}">${cat.name}</option>`
    ).join('');
    
    uploadSelect.innerHTML = `<option value="">选择分类（可选）</option>${options}`;
    filterSelect.innerHTML = `<option value="all">全部分类</option>${options}`;
}

// 创建分类
async function createCategory() {
    const input = document.getElementById('newCategory');
    const name = input.value.trim();
    
    if (!name) {
        alert('请输入分类名称');
        return;
    }
    
    try {
        const res = await fetch(`${API}/api/categories`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });
        
        if (!res.ok) throw new Error('创建失败');
        
        input.value = '';
        await loadCategories();
    } catch (err) {
        alert('创建分类失败');
    }
}

// 删除分类
async function deleteCategory(id) {
    if (!confirm('确定删除该分类？照片不会删除')) return;
    
    try {
        const res = await fetch(`${API}/api/categories/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('删除失败');
        
        await loadCategories();
        await loadPhotos();
    } catch (err) {
        alert('删除分类失败');
    }
}

// 上传照片
async function handleUpload(e) {
    e.preventDefault();
    
    const fileInput = document.getElementById('photoInput');
    const file = fileInput.files[0];
    
    if (!file) {
        alert('请选择照片');
        return;
    }
    
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('categoryId', document.getElementById('categorySelect').value || '');
    formData.append('name', document.getElementById('photoName').value || file.name);
    formData.append('description', document.getElementById('photoDesc').value || '');
    
    try {
        const res = await fetch(`${API}/api/photos`, {
            method: 'POST',
            body: formData
        });
        
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || '上传失败');
        }
        
        // 清空表单
        fileInput.value = '';
        document.getElementById('photoName').value = '';
        document.getElementById('photoDesc').value = '';
        document.getElementById('categorySelect').value = '';
        
        await loadPhotos();
        await loadCategories();
        
        alert('上传成功！');
    } catch (err) {
        alert(err.message);
    }
}

// 渲染照片
function renderPhotos() {
    const grid = document.getElementById('photoGrid');
    const empty = document.getElementById('emptyState');
    
    if (photos.length === 0) {
        grid.style.display = 'none';
        empty.style.display = 'block';
        return;
    }
    
    grid.style.display = 'grid';
    empty.style.display = 'none';
    
    grid.innerHTML = photos.map(photo => {
        const category = categories.find(c => c.id === photo.categoryId);
        return `
            <div class="photo-card">
                <img src="${API}/uploads/${photo.filename}" alt="${photo.name}" loading="lazy">
                <div class="photo-info">
                    <h3 title="${photo.name}">${photo.name}</h3>
                    ${photo.description ? `<p>${photo.description}</p>` : ''}
                    <div class="photo-meta">
                        ${category 
                            ? `<span class="photo-category">${category.name}</span>` 
                            : '<span class="photo-category" style="background:#e9ecef">未分类</span>'
                        }
                        <div class="photo-actions">
                            <button class="btn-edit" onclick="editPhoto('${photo.id}')" title="编辑">✏️</button>
                            <button class="btn-delete" onclick="deletePhoto('${photo.id}')" title="删除">🗑️</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// 编辑照片
function editPhoto(id) {
    const photo = photos.find(p => p.id === id);
    if (!photo) return;
    
    const newName = prompt('输入新名称:', photo.name);
    if (newName === null) return;
    
    const newDesc = prompt('输入新描述:', photo.description || '');
    if (newDesc === null) return;
    
    const newCat = prompt('输入新分类ID（留空或输入null取消分类）:', photo.categoryId || '');
    
    fetch(`${API}/api/photos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: newName,
            description: newDesc,
            categoryId: newCat === '' ? null : newCat
        })
    })
    .then(res => {
        if (!res.ok) throw new Error('更新失败');
        return res.json();
    })
    .then(() => {
        loadPhotos();
        loadCategories();
    })
    .catch(err => alert(err.message));
}

// 删除照片
async function deletePhoto(id) {
    if (!confirm('确定删除该照片？')) return;
    
    try {
        const res = await fetch(`${API}/api/photos/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('删除失败');
        
        await loadPhotos();
        await loadCategories();
    } catch (err) {
        alert('删除失败');
    }
}
