import React, { useState } from 'react';
import type { DuplicateGroup } from '../types';

interface DuplicateDetectorProps {
  duplicateGroups: DuplicateGroup[];
  totalFiles: number;
  recoverableSize: number;
  onReset: () => void;
}

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const DuplicateDetector: React.FC<DuplicateDetectorProps> = ({
  duplicateGroups,
  totalFiles,
  recoverableSize,
  onReset
}) => {
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());

  const toggleGroup = (groupId: number) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId);
    } else {
      newExpanded.add(groupId);
    }
    setExpandedGroups(newExpandedGroups);
  };

  // 展开所有组
  const expandAll = () => {
    setExpandedGroups(new Set(duplicateGroups.map(g => g.group_id)));
  };

  // 收起所有组
  const collapseAll = () => {
    setExpandedGroups(new Set());
  };

  if (duplicateGroups.length === 0) {
    return (
      <div className="card">
        <h2>重复文件检测结果</h2>
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22,4 12,14.01 9,11.01"></polyline>
          </svg>
          <p>没有发现重复文件</p>
          <p style={{ fontSize: '14px' }}>您的文件管理得很好！</p>
        </div>
        <div className="btn-group" style={{ marginTop: '20px' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onReset}
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>重复文件检测结果</h2>
      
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
          <strong>重复组数:</strong> {duplicateGroups.length} 组
        </div>
        <div style={{ 
          background: '#fdf2e9', 
          padding: '10px 15px', 
          borderRadius: '6px' 
        }}>
          <strong>重复文件:</strong> {totalFiles} 个
        </div>
        <div style={{ 
          background: '#e8f8f5', 
          padding: '10px 15px', 
          borderRadius: '6px' 
        }}>
          <strong>可释放空间:</strong> {formatFileSize(recoverableSize)}
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="btn-group" style={{ marginBottom: '15px' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={expandAll}
        >
          展开全部
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={collapseAll}
        >
          收起全部
        </button>
      </div>

      {/* 重复文件组列表 */}
      {duplicateGroups.map((group) => {
        const isExpanded = expandedGroups.has(group.group_id);
        const groupSize = group.files.length > 0 ? group.files[0].file_size : 0;
        const recoverableForGroup = groupSize * (group.files.length - 1);
        
        return (
          <div 
            key={group.group_id} 
            className="card" 
            style={{ 
              marginBottom: '15px',
              border: '1px solid #e74c3c20',
              background: '#fafafa'
            }}
          >
            <div 
              style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                cursor: 'pointer',
                userSelect: 'none'
              }}
              onClick={() => toggleGroup(group.group_id)}
            >
              <h3 style={{ marginBottom: '0' }}>
                <span className="badge badge-danger" style={{ marginRight: '10px' }}>
                  #{group.group_id}
                </span>
                {group.files.length} 个重复文件
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <span style={{ fontSize: '14px', color: '#666' }}>
                  文件大小: {formatFileSize(groupSize)} | 
                  可释放: {formatFileSize(recoverableForGroup)}
                </span>
                <svg 
                  width="20" 
                  height="20" 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke="currentColor" 
                  strokeWidth="2"
                  style={{ 
                    transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease'
                  }}
                >
                  <polyline points="6,9 12,15 18,9"></polyline>
                </svg>
              </div>
            </div>

            {isExpanded && (
              <div style={{ marginTop: '15px' }}>
                <div style={{ 
                  fontSize: '12px', 
                  color: '#999', 
                  marginBottom: '10px' 
                }}>
                  提示：每组建议保留一个文件，删除其余重复文件以释放空间。
                </div>
                <div className="table-container">
                  <table className="table" style={{ fontSize: '13px' }}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>文件名</th>
                        <th>文件路径</th>
                        <th>大小</th>
                        <th>修改时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.files.map((file, index) => (
                        <tr key={index}>
                          <td>
                            {index === 0 ? (
                              <span className="badge badge-success">保留</span>
                            ) : (
                              <span className="badge badge-warning">重复</span>
                            )}
                          </td>
                          <td>
                            <strong>{file.file_name}</strong>
                          </td>
                          <td>
                            <div className="text-truncate" title={file.original_path}>
                              {file.original_path}
                            </div>
                          </td>
                          <td>{formatFileSize(file.file_size)}</td>
                          <td>{file.modified_time}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* 返回按钮 */}
      <div className="btn-group" style={{ marginTop: '20px' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onReset}
        >
          返回
        </button>
      </div>
    </div>
  );
};

export default DuplicateDetector;
