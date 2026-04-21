import React, { useState, useMemo } from 'react';
import type { RenamePlan } from '../types';

interface RenamePreviewProps {
  renamePlan: RenamePlan[];
  conflicts: Record<string, RenamePlan[]>;
  onExecute: (skipConflicts: boolean) => void;
  onReset: () => void;
  isExecuting: boolean;
}

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const RenamePreview: React.FC<RenamePreviewProps> = ({
  renamePlan,
  conflicts,
  onExecute,
  onReset,
  isExecuting
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 10;

  const hasConflicts = Object.keys(conflicts).length > 0;

  // 获取所有冲突的文件路径
  const conflictPaths = useMemo(() => {
    const paths = new Set<string>();
    Object.values(conflicts).forEach(items => {
      items.forEach(item => paths.add(item.original_path));
    });
    return paths;
  }, [conflicts]);

  // 分页
  const totalPages = Math.ceil(renamePlan.length / itemsPerPage);
  const paginatedPlan = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return renamePlan.slice(startIndex, startIndex + itemsPerPage);
  }, [renamePlan, currentPage]);

  // 生成分页按钮
  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pages = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(
        <button
          key={i}
          className={`btn ${i === currentPage ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setCurrentPage(i)}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          {i}
        </button>
      );
    }

    return (
      <div className="btn-group" style={{ justifyContent: 'center', marginTop: '15px' }}>
        <button
          className="btn btn-secondary"
          onClick={() => setCurrentPage(1)}
          disabled={currentPage === 1}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          首页
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          上一页
        </button>
        {pages}
        <button
          className="btn btn-secondary"
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          下一页
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => setCurrentPage(totalPages)}
          disabled={currentPage === totalPages}
          style={{ padding: '6px 12px', fontSize: '12px' }}
        >
          末页
        </button>
      </div>
    );
  };

  if (renamePlan.length === 0) {
    return (
      <div className="card">
        <h2>重命名预览</h2>
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
          </svg>
          <p>暂无重命名计划</p>
          <p style={{ fontSize: '14px' }}>所有文件名已经符合格式，或者没有需要重命名的文件</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>重命名预览</h2>
      
      {/* 统计信息 */}
      <div style={{ 
        display: 'flex', 
        gap: '20px', 
        marginBottom: '15px',
        flexWrap: 'wrap'
      }}>
        <div style={{ 
          background: '#e8f4fc', 
          padding: '10px 15px', 
          borderRadius: '6px' 
        }}>
          <strong>待重命名文件:</strong> {renamePlan.length} 个
        </div>
        {hasConflicts && (
          <div style={{ 
            background: '#fdf2e9', 
            padding: '10px 15px', 
            borderRadius: '6px',
            color: '#e74c3c'
          }}>
            <strong>冲突数量:</strong> {Object.keys(conflicts).length} 个
          </div>
        )}
      </div>

      {/* 冲突警告 */}
      {hasConflicts && (
        <div className="card" style={{ 
          background: '#fdf2e9', 
          border: '1px solid #e74c3c',
          marginBottom: '15px'
        }}>
          <h3 style={{ color: '#e74c3c' }}>⚠️ 检测到重命名冲突</h3>
          <p style={{ marginBottom: '10px' }}>
            以下路径存在冲突，多个文件将被重命名为相同的文件名：
          </p>
          <ul style={{ marginLeft: '20px' }}>
            {Object.entries(conflicts).map(([newPath, items], index) => (
              <li key={index} style={{ marginBottom: '8px' }}>
                <strong>目标路径:</strong> {newPath}<br />
                <strong>涉及文件:</strong>
                <ul style={{ marginLeft: '20px' }}>
                  {items.map((item, i) => (
                    <li key={i}>{item.original_path}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p style={{ marginTop: '10px', fontSize: '14px', color: '#666' }}>
            提示：执行时可以选择跳过冲突项，或者手动调整重命名模式。
          </p>
        </div>
      )}

      {/* 重命名表格 */}
      <div style={{ marginBottom: '10px', color: '#666', fontSize: '14px' }}>
        显示 {paginatedPlan.length} 条，共 {renamePlan.length} 条
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>原文件名</th>
              <th>新文件名</th>
              <th>大小</th>
              <th>修改时间</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {paginatedPlan.map((item, index) => {
              const isConflict = conflictPaths.has(item.original_path);
              const actualIndex = (currentPage - 1) * itemsPerPage + index + 1;
              
              return (
                <tr key={index} style={{ 
                  backgroundColor: isConflict ? '#fdf2e9' : undefined 
                }}>
                  <td>{actualIndex}</td>
                  <td>
                    <div className="text-truncate" title={item.original_name}>
                      {item.original_name}
                    </div>
                    <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>
                      <span className="text-truncate" title={item.original_path}>
                        {item.original_path}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div style={{ 
                      color: '#27ae60', 
                      fontWeight: '500'
                    }}>
                      {item.new_name}
                    </div>
                    <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>
                      <span className="text-truncate" title={item.new_path}>
                        {item.new_path}
                      </span>
                    </div>
                  </td>
                  <td>{formatFileSize(item.file_size)}</td>
                  <td>{item.modified_time}</td>
                  <td>
                    {isConflict ? (
                      <span className="badge badge-danger">冲突</span>
                    ) : (
                      <span className="badge badge-success">正常</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {renderPagination()}

      {/* 操作按钮 */}
      <div className="btn-group" style={{ marginTop: '20px' }}>
        {hasConflicts ? (
          <>
            <button
              type="button"
              className="btn btn-success"
              onClick={() => onExecute(true)}
              disabled={isExecuting}
            >
              {isExecuting ? '执行中...' : '执行重命名（跳过冲突）'}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onExecute(false)}
              disabled={isExecuting}
              title="如果存在冲突，此操作将失败"
            >
              {isExecuting ? '执行中...' : '强制执行（不推荐）'}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-success"
            onClick={() => onExecute(true)}
            disabled={isExecuting}
          >
            {isExecuting ? '执行中...' : '确认执行重命名'}
          </button>
        )}
        
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onReset}
          disabled={isExecuting}
        >
          取消
        </button>
      </div>
    </div>
  );
};

export default RenamePreview;
