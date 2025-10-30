// Firebase initialization module (matches lecture style)
// Import Firebase SDK modules via ES Modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-analytics.js";
import { getDatabase, ref, push, set, onValue, update, remove } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyBg5THwMilT6IkpcQ-L2tpnFRoDwpYewbk",
    authDomain: "hye-todo-backhend.firebaseapp.com",
    projectId: "hye-todo-backhend",
    storageBucket: "hye-todo-backhend.firebasestorage.app",
    messagingSenderId: "1067507085271",
    appId: "1:1067507085271:web:60230746d712065a236592",
    measurementId: "G-PY2D296P2Y",
    databaseURL: "https://hye-todo-backhend-default-rtdb.firebaseio.com/"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const db = getDatabase(app);

// Expose to window so non-module scripts can access (e.g., script.js)
window.firebaseApp = app;
window.firebaseDb = db;

export default app;

// ===== Application logic (migrated from script.js) =====
class TodoApp {
    constructor() {
        this.todos = [];
        this.currentFilter = 'all';
        this.editingId = null;
        
        this.initializeElements();
        this.bindEvents();
        this.startRealtimeSync();
        this.render();
    }
    startRealtimeSync() {
        const todosRef = ref(db, 'todos');
        onValue(todosRef, (snapshot) => {
            const data = snapshot.val() || {};
            const loaded = Object.entries(data).map(([id, todo]) => ({ id, ...todo }));
            // 최신순 정렬
            loaded.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            this.todos = loaded;
            this.render();
        });
    }
    
    initializeElements() {
        this.todoInput = document.getElementById('todoInput');
        this.addBtn = document.getElementById('addBtn');
        this.todoList = document.getElementById('todoList');
        this.todoCount = document.getElementById('todoCount');
        this.completedCount = document.getElementById('completedCount');
        this.emptyState = document.getElementById('emptyState');
        this.filterBtns = document.querySelectorAll('.filter-btn');
    }
    
    bindEvents() {
        // 할일 추가
        this.addBtn.addEventListener('click', () => this.addTodo());
        this.todoInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addTodo();
        });
        
        // 필터 버튼
        this.filterBtns.forEach(btn => {
            btn.addEventListener('click', (e) => this.setFilter(e.target.dataset.filter));
        });
    }
    
    async addTodo() {
        const text = this.todoInput.value.trim();
        if (!text) {
            this.showMessage('할일을 입력해주세요!', 'warning');
            return;
        }
        
        if (this.editingId !== null) {
            // 수정 모드
            this.updateTodo(this.editingId, text);
            this.editingId = null;
            this.addBtn.textContent = '추가';
        } else {
            // 새 할일 추가
            try {
                const todosRef = ref(db, 'todos');
                const newTodoRef = push(todosRef);
                const todo = {
                    text: text,
                    completed: false,
                    createdAt: new Date().toISOString()
                };
                await set(newTodoRef, todo);
                // onValue 리스너가 자동으로 목록을 갱신합니다.
            } catch (err) {
                this.showMessage('추가 중 오류가 발생했습니다.', 'error');
                console.error(err);
                return;
            }
        }
        
        this.todoInput.value = '';
        this.render();
        this.showMessage(this.editingId === null ? '할일이 추가되었습니다!' : '할일이 수정되었습니다!', 'success');
    }
    
    async updateTodo(id, newText) {
        const todoRef = ref(db, `todos/${id}`);
        await update(todoRef, { text: newText, updatedAt: new Date().toISOString() });
    }
    
    async toggleTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (!todo) return;
        const newCompleted = !todo.completed;
        const todoRef = ref(db, `todos/${id}`);
        await update(todoRef, {
            completed: newCompleted,
            completedAt: newCompleted ? new Date().toISOString() : null
        });
    }
    
    editTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (todo) {
            this.todoInput.value = todo.text;
            this.todoInput.focus();
            this.editingId = id;
            this.addBtn.textContent = '수정';
        }
    }
    
    async deleteTodo(id) {
        if (!confirm('정말로 이 할일을 삭제하시겠습니까?')) return;
        const todoRef = ref(db, `todos/${id}`);
        await remove(todoRef);
        this.showMessage('할일이 삭제되었습니다!', 'info');
    }
    
    setFilter(filter) {
        this.currentFilter = filter;
        
        // 필터 버튼 활성화 상태 업데이트
        this.filterBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.render();
    }
    
    getFilteredTodos() {
        switch (this.currentFilter) {
            case 'pending':
                return this.todos.filter(todo => !todo.completed);
            case 'completed':
                return this.todos.filter(todo => todo.completed);
            default:
                return this.todos;
        }
    }
    
    render() {
        const filteredTodos = this.getFilteredTodos();
        
        // 할일 목록 렌더링
        this.todoList.innerHTML = '';
        
        if (filteredTodos.length === 0) {
            this.emptyState.style.display = 'block';
            this.todoList.style.display = 'none';
        } else {
            this.emptyState.style.display = 'none';
            this.todoList.style.display = 'block';
            
            filteredTodos.forEach(todo => {
                const li = this.createTodoElement(todo);
                this.todoList.appendChild(li);
            });
        }
        
        // 통계 업데이트
        this.updateStats();
    }
    
    createTodoElement(todo) {
        const li = document.createElement('li');
        li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
        li.innerHTML = `
            <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''}>
            <span class="todo-text">${this.escapeHtml(todo.text)}</span>
            <div class="todo-actions">
                <button class="edit-btn" title="수정">✏️</button>
                <button class="delete-btn" title="삭제">🗑️</button>
            </div>
        `;
        
        // 이벤트 바인딩
        const checkbox = li.querySelector('.todo-checkbox');
        const editBtn = li.querySelector('.edit-btn');
        const deleteBtn = li.querySelector('.delete-btn');
        
        checkbox.addEventListener('change', () => this.toggleTodo(todo.id));
        editBtn.addEventListener('click', () => this.editTodo(todo.id));
        deleteBtn.addEventListener('click', () => this.deleteTodo(todo.id));
        
        return li;
    }
    
    updateStats() {
        const totalTodos = this.todos.length;
        const completedTodos = this.todos.filter(todo => todo.completed).length;
        
        this.todoCount.textContent = `총 ${totalTodos}개`;
        this.completedCount.textContent = `완료 ${completedTodos}개`;
    }
    
    // localStorage 제거: Firebase가 단일 소스입니다.
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    showMessage(message, type = 'info') {
        // 기존 메시지 제거
        const existingMessage = document.querySelector('.message');
        if (existingMessage) {
            existingMessage.remove();
        }
        
        // 새 메시지 생성
        const messageDiv = document.createElement('div');
        messageDiv.className = `message message-${type}`;
        messageDiv.textContent = message;
        
        // 스타일 적용
        Object.assign(messageDiv.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '15px 20px',
            borderRadius: '8px',
            color: 'white',
            fontWeight: '500',
            zIndex: '1000',
            animation: 'slideInRight 0.3s ease',
            maxWidth: '300px',
            wordWrap: 'break-word'
        });
        
        // 타입별 색상
        const colors = {
            success: '#28a745',
            warning: '#ffc107',
            info: '#17a2b8',
            error: '#dc3545'
        };
        messageDiv.style.backgroundColor = colors[type] || colors.info;
        
        document.body.appendChild(messageDiv);
        
        // 3초 후 자동 제거
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.style.animation = 'slideOutRight 0.3s ease';
                setTimeout(() => {
                    if (messageDiv.parentNode) {
                        messageDiv.remove();
                    }
                }, 300);
            }
        }, 3000);
    }
}

// CSS 애니메이션 추가
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// 앱 초기화
document.addEventListener('DOMContentLoaded', () => {
    new TodoApp();
});


