import React, { useState, useMemo } from 'react';
import type { FileInfo } from '../types';

interface FileTableProps {
  files: FileInfo[];
  title?: string;
  showStats?: boolean;
}

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const FileTable: React.FC<FileTableProps> = ({ files, title = '文件列表', showStats = true }) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 10;

  // 获取所有文件类型
  const fileTypes = useMemo(() => {
    const types = new Set<string>();
    files.forEach(file => types.add(file.file_type));
    return Array.from(types).sort();
  }, [files]);

  // 过滤和搜索文件
  const filteredFiles = useMemo(() => {
    return files.filter(file => {
      // 搜索过滤
      const matchesSearch = searchTerm === '' || 
        file.file_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        file.original_path.toLowerCase().includes(searchTerm.toLowerCase()) ||
        file.experiment_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        file.sample_number.toLowerCase().includes(searchTerm.toLowerCase());

      // 文件类型过滤
      const matchesType = filterType === 'all' || file.file_type === filterType;

      // 提取状态过滤
      const matchesStatus = filterStatus === 'all' || file.extraction_status === filterStatus;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [files, searchTerm, filterType, filterStatus]);

  // 分页
  const totalPages = Math.ceil(filteredFiles.length / itemsPerPage);
  const paginatedFiles = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredFiles.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredFiles, currentPage]);

  // 统计信息
  const stats = useMemo(() => {
    const completeCount = files.filter(f => f.extraction_status === 'complete').length;
    const partialCount = files.length - completeCount;
    const totalSize = files.reduce((sum, f) => sum + f.file_size, 0);
    
    return {
      totalCount: files.length,
      completeCount,
      partialCount,
      totalSize: formatFileSize(totalSize)
    };
  }, [files]);

  // 当过滤条件改变时，重置到第一页
  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleFilterTypeChange = (value: string) => {
    setFilterType(value);
    setCurrentPage(1);
  };

  const handleFilterStatusChange = (value: string) => {
    setFilterStatus(value);
    setCurrentPage(1);
  };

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

  if (files.length === 0) {
    return (
      <div className="card">
        <h2>{title}</h2>
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14,2 14,8 20,8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
            <polyline points="10,9 9,9 8,9"></polyline>
          </svg>
          <p>暂无文件数据</p>
          <p style={{ fontSize: '14px' }}>请先扫描目录以获取文件列表</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>{title}</h2>
      
      {showStats && (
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
            <strong>总文件数:</strong> {stats.totalCount}
          </div>
          <div style={{ 
            background: '#e8f8f5', 
            padding: '10px 15px', 
            borderRadius: '6px' 
          }}>
            <strong>信息完整:</strong> {stats.completeCount}
          </div>
          <div style={{ 
            background: '#fff3cd', 
            padding: '10px 15px', 
            borderRadius: '6px' 
          }}>
            <strong>信息缺失:</strong> {stats.partialCount}
          </div>
          <div style={{ 
            background: '#f5f7fa', 
            padding: '10px 15px', 
            borderRadius: '6px' 
          }}>
            <strong>总大小:</strong> {stats.totalSize}
          </div>
        </div>
      )}

      {/* 搜索和筛选 */}
      <div className="search-container">
        <input
          type="text"
          className="search-input"
          placeholder="搜索文件名、路径、实验编号、样本编号..."
          value={searchTerm}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
        
        <select
          className="filter-select"
          value={filterType}
          onChange={(e) => handleFilterTypeChange(e.target.value)}
        >
          <option value="all">所有类型</option>
          {fileTypes.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>

        <select
          className="filter-select"
          value={filterStatus}
          onChange={(e) => handleFilterStatusChange(e.target.value)}
        >
          <option value="all">所有状态</option>
          <option value="complete">信息完整</option>
          <option value="partial">信息缺失</option>
        </select>
      </div>

      {filteredFiles.length === 0 ? (
        <div className="empty-state" style={{ padding: '20px' }}>
          <p>没有找到匹配的文件</p>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: '10px', color: '#666', fontSize: '14px' }}>
            显示 {paginatedFiles.length} 条，共 {filteredFiles.length} 条
          </div>

          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>文件名</th>
                  <th>文件类型</th>
                  <th>大小</th>
                  <th>修改时间</th>
                  <th>实验日期</th>
                  <th>实验编号</th>
                  <th>样本编号</th>
                  <th>版本</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {paginatedFiles.map((file, index) => (
                  <tr key={index}>
                    <td>
                      <div className="text-truncate" title={file.file_name}>
                        {file.file_name}
                      </div>
                      <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>
                        <span className="text-truncate" title={file.parent_directory}>
                          {file.parent_directory}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-info`}>
                        {file.file_type}
                      </span>
                    </td>
                    <td>{formatFileSize(file.file_size)}</td>
                    <td>{file.modified_time}</td>
                    <td>{file.experiment_date}</td>
                    <td>
                      {file.experiment_number !== '未知' ? (
                        <span className="badge badge-success">{file.experiment_number}</span>
                      ) : (
                        <span className="badge badge-warning">{file.experiment_number}</span>
                      )}
                    </td>
                    <td>
                      {file.sample_number !== '未知' ? (
                        <span className="badge badge-success">{file.sample_number}</span>
                      ) : (
                        <span className="badge badge-warning">{file.sample_number}</span>
                      )}
                    </td>
                    <td>
                      {file.version !== '未知' ? (
                        <span className="badge badge-info">{file.version}</span>
                      ) : (
                        <span className="badge badge-warning">{file.version}</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${file.extraction_status === 'complete' ? 'badge-success' : 'badge-warning'}`}>
                        {file.extraction_status === 'complete' ? '完整' : '缺失'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {renderPagination()}
        </>
      )}
    </div>
  );
};

export default FileTable;
