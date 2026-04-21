#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
实验数据管理工具 - Flask 后端 API
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import json
from pathlib import Path

# 导入现有模块
from data_manager import (
    FileScanner, 
    MetaExtractor, 
    IndexGenerator, 
    FileRenamer, 
    DuplicateDetector
)

app = Flask(__name__)
CORS(app)  # 允许跨域请求

# 全局状态，用于跟踪任务进度
task_status = {
    'status': 'idle',  # idle, processing, completed, error
    'message': '',
    'progress': 0,
    'result': None
}


@app.route('/api/scan', methods=['POST'])
def scan_directory():
    """
    扫描目录并提取文件元信息
    """
    global task_status
    
    try:
        data = request.get_json()
        directory = data.get('directory')
        recursive = data.get('recursive', True)
        
        if not directory:
            return jsonify({
                'success': False,
                'error': '请提供目录路径'
            }), 400
        
        # 更新状态
        task_status = {
            'status': 'processing',
            'message': '正在扫描目录...',
            'progress': 20,
            'result': None
        }
        
        # 检查目录是否存在
        directory_path = Path(directory)
        if not directory_path.exists():
            task_status = {
                'status': 'error',
                'message': f'目录不存在: {directory}',
                'progress': 0,
                'result': None
            }
            return jsonify({
                'success': False,
                'error': f'目录不存在: {directory}'
            }), 404
        
        if not directory_path.is_dir():
            task_status = {
                'status': 'error',
                'message': f'路径不是目录: {directory}',
                'progress': 0,
                'result': None
            }
            return jsonify({
                'success': False,
                'error': f'路径不是目录: {directory}'
            }), 400
        
        # 扫描文件
        task_status['message'] = '正在扫描文件...'
        task_status['progress'] = 40
        files = FileScanner.scan_directory(directory, recursive=recursive)
        
        if not files:
            task_status = {
                'status': 'completed',
                'message': '没有找到支持的文件类型',
                'progress': 100,
                'result': {
                    'files': [],
                    'total_count': 0,
                    'complete_count': 0,
                    'partial_count': 0
                }
            }
            return jsonify({
                'success': True,
                'data': {
                    'files': [],
                    'total_count': 0,
                    'complete_count': 0,
                    'partial_count': 0
                },
                'message': '没有找到支持的文件类型'
            })
        
        # 提取元信息
        task_status['message'] = '正在提取元信息...'
        task_status['progress'] = 60
        files_with_metadata = [MetaExtractor.extract_metadata(file) for file in files]
        
        # 统计提取情况
        complete_count = sum(1 for f in files_with_metadata if f['extraction_status'] == 'complete')
        partial_count = len(files_with_metadata) - complete_count
        
        task_status = {
            'status': 'completed',
            'message': f'扫描完成，共找到 {len(files_with_metadata)} 个文件',
            'progress': 100,
            'result': {
                'files': files_with_metadata,
                'total_count': len(files_with_metadata),
                'complete_count': complete_count,
                'partial_count': partial_count
            }
        }
        
        return jsonify({
            'success': True,
            'data': {
                'files': files_with_metadata,
                'total_count': len(files_with_metadata),
                'complete_count': complete_count,
                'partial_count': partial_count
            },
            'message': f'扫描完成，共找到 {len(files_with_metadata)} 个文件'
        })
        
    except Exception as e:
        task_status = {
            'status': 'error',
            'message': str(e),
            'progress': 0,
            'result': None
        }
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/rename-preview', methods=['POST'])
def rename_preview():
    """
    生成重命名预览
    """
    try:
        data = request.get_json()
        files = data.get('files', [])
        rename_pattern = data.get('rename_pattern')
        
        if not files:
            return jsonify({
                'success': False,
                'error': '请提供文件列表'
            }), 400
        
        # 生成重命名计划
        rename_plan = FileRenamer.generate_rename_plan(files, rename_pattern)
        
        # 检查冲突
        conflicts = FileRenamer.check_rename_conflicts(rename_plan)
        
        return jsonify({
            'success': True,
            'data': {
                'rename_plan': rename_plan,
                'conflicts': conflicts,
                'total_count': len(rename_plan),
                'conflict_count': len(conflicts)
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/execute-rename', methods=['POST'])
def execute_rename():
    """
    执行重命名
    """
    global task_status
    
    try:
        data = request.get_json()
        rename_plan = data.get('rename_plan', [])
        skip_conflicts = data.get('skip_conflicts', True)
        
        if not rename_plan:
            return jsonify({
                'success': False,
                'error': '请提供重命名计划'
            }), 400
        
        task_status = {
            'status': 'processing',
            'message': '正在执行重命名...',
            'progress': 50,
            'result': None
        }
        
        # 执行重命名
        success_count, fail_count, errors = FileRenamer.execute_rename(
            rename_plan, 
            skip_conflicts=skip_conflicts
        )
        
        task_status = {
            'status': 'completed',
            'message': f'重命名完成: 成功 {success_count} 个，失败 {fail_count} 个',
            'progress': 100,
            'result': {
                'success_count': success_count,
                'fail_count': fail_count,
                'errors': errors
            }
        }
        
        return jsonify({
            'success': True,
            'data': {
                'success_count': success_count,
                'fail_count': fail_count,
                'errors': errors
            },
            'message': f'重命名完成: 成功 {success_count} 个，失败 {fail_count} 个'
        })
        
    except Exception as e:
        task_status = {
            'status': 'error',
            'message': str(e),
            'progress': 0,
            'result': None
        }
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/detect-duplicates', methods=['POST'])
def detect_duplicates():
    """
    检测重复文件
    """
    global task_status
    
    try:
        data = request.get_json()
        files = data.get('files', [])
        fast_mode = data.get('fast_mode', False)
        
        if not files:
            return jsonify({
                'success': False,
                'error': '请提供文件列表'
            }), 400
        
        task_status = {
            'status': 'processing',
            'message': '正在检测重复文件...',
            'progress': 50,
            'result': None
        }
        
        # 检测重复文件
        duplicates = DuplicateDetector.detect_duplicates(files, fast_mode=fast_mode)
        
        # 转换为列表格式，方便前端处理
        duplicate_groups = []
        for group_id, (file_hash, files_list) in enumerate(duplicates.items(), 1):
            duplicate_groups.append({
                'group_id': group_id,
                'file_hash': file_hash,
                'file_count': len(files_list),
                'files': files_list
            })
        
        # 计算可释放空间
        total_duplicate_size = 0
        for files_list in duplicates.values():
            if len(files_list) > 1:
                group_size = files_list[0]['file_size']
                total_duplicate_size += group_size * (len(files_list) - 1)
        
        task_status = {
            'status': 'completed',
            'message': f'检测完成，发现 {len(duplicate_groups)} 组重复文件',
            'progress': 100,
            'result': {
                'duplicate_groups': duplicate_groups,
                'total_groups': len(duplicate_groups),
                'total_files': sum(len(files_list) for files_list in duplicates.values()),
                'recoverable_size': total_duplicate_size
            }
        }
        
        return jsonify({
            'success': True,
            'data': {
                'duplicate_groups': duplicate_groups,
                'total_groups': len(duplicate_groups),
                'total_files': sum(len(files_list) for files_list in duplicates.values()),
                'recoverable_size': total_duplicate_size
            },
            'message': f'检测完成，发现 {len(duplicate_groups)} 组重复文件'
        })
        
    except Exception as e:
        task_status = {
            'status': 'error',
            'message': str(e),
            'progress': 0,
            'result': None
        }
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/generate-index', methods=['POST'])
def generate_index():
    """
    生成文件索引
    """
    try:
        data = request.get_json()
        files = data.get('files', [])
        output_path = data.get('output_path')
        output_format = data.get('output_format', 'csv')
        
        if not files:
            return jsonify({
                'success': False,
                'error': '请提供文件列表'
            }), 400
        
        if not output_path:
            return jsonify({
                'success': False,
                'error': '请提供输出文件路径'
            }), 400
        
        # 生成索引
        success = IndexGenerator.generate_index(files, output_path, output_format)
        
        if success:
            return jsonify({
                'success': True,
                'message': f'索引已成功导出到 {output_path}'
            })
        else:
            return jsonify({
                'success': False,
                'error': '生成索引失败'
            }), 500
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/status', methods=['GET'])
def get_status():
    """
    获取当前任务状态
    """
    return jsonify(task_status)


@app.route('/api/reset-status', methods=['POST'])
def reset_status():
    """
    重置任务状态
    """
    global task_status
    task_status = {
        'status': 'idle',
        'message': '',
        'progress': 0,
        'result': None
    }
    return jsonify(task_status)


@app.route('/health', methods=['GET'])
def health_check():
    """
    健康检查接口
    """
    return jsonify({
        'status': 'ok',
        'message': '实验数据管理工具 API 运行正常'
    })


if __name__ == '__main__':
    print("="*80)
    print("实验数据管理工具 - Flask 后端 API")
    print("="*80)
    print("\n服务地址: http://localhost:5000")
    print("API 文档:")
    print("  - GET  /health          健康检查")
    print("  - POST /api/scan        扫描目录")
    print("  - POST /api/rename-preview  生成重命名预览")
    print("  - POST /api/execute-rename  执行重命名")
    print("  - POST /api/detect-duplicates  检测重复文件")
    print("  - POST /api/generate-index    生成文件索引")
    print("  - GET  /api/status      获取任务状态")
    print("  - POST /api/reset-status  重置任务状态")
    print("\n" + "="*80)
    
    app.run(debug=True, host='0.0.0.0', port=5000)
