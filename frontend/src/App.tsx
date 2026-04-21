import React, { useState, useCallback } from 'react';
import StatusIndicator from './components/StatusIndicator';
import DirectoryInput from './components/DirectoryInput';
import ParameterConfig from './components/ParameterConfig';
import FileTable from './components/FileTable';
import RenamePreview from './components/RenamePreview';
import DuplicateDetector from './components/DuplicateDetector';
import {
  scanDirectory,
  generateRenamePreview,
  executeRename,
  detectDuplicates
} from './services/api';
import type {
  FileInfo,
  TaskStatus,
  RenamePlan,
  DuplicateGroup
} from './types';

// 视图类型
type ViewType = 'scan' | 'renamePreview' | 'duplicateResults';

const App: React.FC = () => {
  // 状态管理
  const [taskStatus, setTaskStatus] = useState<TaskStatus>({
    status: 'idle',
    message: '',
    progress: 0,
    result: null
  });

  const [files, setFiles] = useState<FileInfo[]>([]);
  const [currentView, setCurrentView] = useState<ViewType>('scan');

  // 重命名相关状态
  const [renamePlan, setRenamePlan] = useState<RenamePlan[]>([]);
  const [renameConflicts, setRenameConflicts] = useState<Record<string, RenamePlan[]>>({});
  const [renamePattern, setRenamePattern] = useState<string>('{date}_{exp}_{sample}_v{version}{ext}');

  // 重复检测相关状态
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [totalDuplicateFiles, setTotalDuplicateFiles] = useState<number>(0);
  const [recoverableSize, setRecoverableSize] = useState<number>(0);
  const [fastDuplicateMode, setFastDuplicateMode] = useState<boolean>(false);

  // 扫描目录
  const handleScan = useCallback(async (directory: string, recursive: boolean) => {
    setTaskStatus({
      status: 'processing',
      message: '正在扫描目录...',
      progress: 20,
      result: null
    });

    try {
      const response = await scanDirectory(directory, recursive);
      
      if (response.success && response.data) {
        setFiles(response.data.files);
        setTaskStatus({
          status: 'completed',
          message: response.message || '扫描完成',
          progress: 100,
          result: response.data
        });
        // 重置其他视图
        setCurrentView('scan');
        setRenamePlan([]);
        setRenameConflicts({});
        setDuplicateGroups([]);
      } else {
        setTaskStatus({
          status: 'error',
          message: response.error || '扫描失败',
          progress: 0,
          result: null
        });
      }
    } catch (error) {
      setTaskStatus({
        status: 'error',
        message: error instanceof Error ? error.message : '网络错误',
        progress: 0,
        result: null
      });
    }
  }, []);

  // 生成重命名预览
  const handleGenerateRenamePreview = useCallback(async () => {
    if (files.length === 0) return;

    setTaskStatus({
      status: 'processing',
      message: '正在生成重命名预览...',
      progress: 50,
      result: null
    });

    try {
      const response = await generateRenamePreview(files, renamePattern);
      
      if (response.success && response.data) {
        setRenamePlan(response.data.rename_plan);
        setRenameConflicts(response.data.conflicts);
        setCurrentView('renamePreview');
        setTaskStatus({
          status: 'completed',
          message: `生成了 ${response.data.total_count} 个重命名计划`,
          progress: 100,
          result: response.data
        });
      } else {
        setTaskStatus({
          status: 'error',
          message: response.error || '生成重命名预览失败',
          progress: 0,
          result: null
        });
      }
    } catch (error) {
      setTaskStatus({
        status: 'error',
        message: error instanceof Error ? error.message : '网络错误',
        progress: 0,
        result: null
      });
    }
  }, [files, renamePattern]);

  // 执行重命名
  const handleExecuteRename = useCallback(async (skipConflicts: boolean) => {
    if (renamePlan.length === 0) return;

    setTaskStatus({
      status: 'processing',
      message: '正在执行重命名...',
      progress: 50,
      result: null
    });

    try {
      const response = await executeRename(renamePlan, skipConflicts);
      
      if (response.success) {
        setTaskStatus({
          status: 'completed',
          message: response.message || '重命名完成',
          progress: 100,
          result: response.data
        });
        
        // 重置重命名相关状态
        setRenamePlan([]);
        setRenameConflicts({});
        setCurrentView('scan');
        
        // 提示用户重新扫描以获取更新后的文件列表
        alert('重命名操作已完成。请重新扫描目录以获取更新后的文件列表。');
      } else {
        setTaskStatus({
          status: 'error',
          message: response.error || '执行重命名失败',
          progress: 0,
          result: null
        });
      }
    } catch (error) {
      setTaskStatus({
        status: 'error',
        message: error instanceof Error ? error.message : '网络错误',
        progress: 0,
        result: null
      });
    }
  }, [renamePlan]);

  // 检测重复文件
  const handleDetectDuplicates = useCallback(async () => {
    if (files.length === 0) return;

    setTaskStatus({
      status: 'processing',
      message: '正在检测重复文件...',
      progress: 50,
      result: null
    });

    try {
      const response = await detectDuplicates(files, fastDuplicateMode);
      
      if (response.success && response.data) {
        setDuplicateGroups(response.data.duplicate_groups);
        setTotalDuplicateFiles(response.data.total_files);
        setRecoverableSize(response.data.recoverable_size);
        setCurrentView('duplicateResults');
        setTaskStatus({
          status: 'completed',
          message: response.message || '重复检测完成',
          progress: 100,
          result: response.data
        });
      } else {
        setTaskStatus({
          status: 'error',
          message: response.error || '检测重复文件失败',
          progress: 0,
          result: null
        });
      }
    } catch (error) {
      setTaskStatus({
        status: 'error',
        message: error instanceof Error ? error.message : '网络错误',
        progress: 0,
        result: null
      });
    }
  }, [files, fastDuplicateMode]);

  // 重置视图
  const handleResetView = useCallback(() => {
    setCurrentView('scan');
    setRenamePlan([]);
    setRenameConflicts({});
    setDuplicateGroups([]);
  }, []);

  // 检查是否正在处理
  const isProcessing = taskStatus.status === 'processing';

  return (
    <div className="container">
      <h1>实验数据管理工具</h1>
      
      {/* 状态指示器 */}
      {taskStatus.status !== 'idle' && (
        <StatusIndicator status={taskStatus} />
      )}

      {/* 视图导航 */}
      {currentView !== 'scan' && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <div className="btn-group">
            <button
              type="button"
              className={`btn ${currentView === 'scan' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCurrentView('scan')}
              disabled={isProcessing}
            >
              文件列表
            </button>
            {renamePlan.length > 0 && (
              <button
                type="button"
                className={`btn ${currentView === 'renamePreview' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setCurrentView('renamePreview')}
                disabled={isProcessing}
              >
                重命名预览 ({renamePlan.length})
              </button>
            )}
            {duplicateGroups.length > 0 && (
              <button
                type="button"
                className={`btn ${currentView === 'duplicateResults' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setCurrentView('duplicateResults')}
                disabled={isProcessing}
              >
                重复文件 ({duplicateGroups.length}组)
              </button>
            )}
          </div>
        </div>
      )}

      {/* 主内容区域 */}
      {currentView === 'scan' && (
        <>
          {/* 目录输入 */}
          <DirectoryInput
            onScan={handleScan}
            isScanning={isProcessing}
          />

          {/* 参数配置（只有当有文件时才显示） */}
          {files.length > 0 && (
            <ParameterConfig
              renamePattern={renamePattern}
              onRenamePatternChange={setRenamePattern}
              fastDuplicateMode={fastDuplicateMode}
              onFastDuplicateModeChange={setFastDuplicateMode}
              onGenerateRenamePreview={handleGenerateRenamePreview}
              onDetectDuplicates={handleDetectDuplicates}
              hasFiles={files.length > 0}
              isProcessing={isProcessing}
            />
          )}

          {/* 文件列表 */}
          <FileTable
            files={files}
            title="扫描结果 - 文件列表"
            showStats={true}
          />
        </>
      )}

      {/* 重命名预览视图 */}
      {currentView === 'renamePreview' && (
        <RenamePreview
          renamePlan={renamePlan}
          conflicts={renameConflicts}
          onExecute={handleExecuteRename}
          onReset={handleResetView}
          isExecuting={isProcessing}
        />
      )}

      {/* 重复文件检测结果视图 */}
      {currentView === 'duplicateResults' && (
        <DuplicateDetector
          duplicateGroups={duplicateGroups}
          totalFiles={totalDuplicateFiles}
          recoverableSize={recoverableSize}
          onReset={handleResetView}
        />
      )}

      {/* 页脚信息 */}
      <div style={{ 
        textAlign: 'center', 
        marginTop: '40px', 
        paddingTop: '20px',
        borderTop: '1px solid #eee',
        color: '#999',
        fontSize: '14px'
      }}>
        <p>实验数据管理工具 - 前端版本</p>
        <p style={{ marginTop: '5px' }}>
          支持文件扫描、元信息提取、重命名预览与执行、重复文件检测
        </p>
      </div>
    </div>
  );
};

export default App;
