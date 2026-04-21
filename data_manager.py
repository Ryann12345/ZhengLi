#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
实验数据管理工具 - 命令行工具
用于整理、索引、重命名和检测重复的实验数据文件
"""

import argparse
import os
import re
import hashlib
import json
import csv
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Any, Tuple, Optional
from collections import defaultdict

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False


class FileScanner:
    """文件扫描器 - 负责递归扫描目录并识别文件类型"""
    
    SUPPORTED_EXTENSIONS = {
        '.csv': 'CSV',
        '.xlsx': 'Excel',
        '.xls': 'Excel',
        '.txt': 'Text',
        '.json': 'JSON',
        '.png': 'Image',
        '.jpg': 'Image',
        '.jpeg': 'Image',
        '.bmp': 'Image',
        '.gif': 'Image',
        '.pdf': 'PDF',
        '.xml': 'XML',
        '.yaml': 'YAML',
        '.yml': 'YAML',
        '.log': 'Log',
        '.dat': 'Data',
        '.bin': 'Binary'
    }
    
    @staticmethod
    def scan_directory(directory: str, recursive: bool = True) -> List[Dict[str, Any]]:
        """
        扫描目录中的文件
        
        Args:
            directory: 要扫描的目录路径
            recursive: 是否递归扫描子目录
            
        Returns:
            文件信息列表
        """
        directory_path = Path(directory)
        if not directory_path.exists():
            raise FileNotFoundError(f"目录不存在: {directory}")
        if not directory_path.is_dir():
            raise NotADirectoryError(f"路径不是目录: {directory}")
        
        files = []
        pattern = '**/*' if recursive else '*'
        
        for file_path in directory_path.glob(pattern):
            if file_path.is_file():
                file_info = FileScanner._get_file_info(file_path)
                if file_info:
                    files.append(file_info)
        
        return files
    
    @staticmethod
    def _get_file_info(file_path: Path) -> Optional[Dict[str, Any]]:
        """
        获取单个文件的基本信息
        
        Args:
            file_path: 文件路径
            
        Returns:
            文件信息字典，如果文件类型不支持则返回None
        """
        extension = file_path.suffix.lower()
        
        if extension not in FileScanner.SUPPORTED_EXTENSIONS:
            return None
        
        try:
            stat = file_path.stat()
            file_type = FileScanner.SUPPORTED_EXTENSIONS[extension]
            
            return {
                'original_path': str(file_path),
                'file_name': file_path.name,
                'file_extension': extension,
                'file_type': file_type,
                'file_size': stat.st_size,
                'modified_time': datetime.fromtimestamp(stat.st_mtime).strftime('%Y-%m-%d %H:%M:%S'),
                'created_time': datetime.fromtimestamp(stat.st_ctime).strftime('%Y-%m-%d %H:%M:%S'),
                'parent_directory': str(file_path.parent)
            }
        except Exception as e:
            print(f"警告: 无法获取文件信息 {file_path}: {e}")
            return None


class MetaExtractor:
    """元信息提取器 - 从文件名中提取实验相关信息"""
    
    DATE_PATTERNS = [
        re.compile(r'(\d{4})[-_./]?(\d{2})[-_./]?(\d{2})'),  # 2023-01-15, 2023_01_15, 20230115
        re.compile(r'(\d{2})[-_./]?(\d{2})[-_./]?(\d{4})'),  # 15-01-2023, 15_01_2023
        re.compile(r'(\d{4})(\d{2})(\d{2})'),  # 20230115
    ]
    
    EXPERIMENT_PATTERNS = [
        re.compile(r'exp[-_]?(\d+)', re.IGNORECASE),  # exp-001, EXP_002, exp003
        re.compile(r'experiment[-_]?(\d+)', re.IGNORECASE),  # experiment-001
        re.compile(r'test[-_]?(\d+)', re.IGNORECASE),  # test-001
        re.compile(r'(\d+)[-_]?exp', re.IGNORECASE),  # 001-exp
        re.compile(r'^\s*(\d+)\s*[-_]', re.IGNORECASE),  # 001-test.csv
    ]
    
    SAMPLE_PATTERNS = [
        re.compile(r'sample[-_]?(\d+)', re.IGNORECASE),  # sample-001
        re.compile(r's[-_]?(\d+)', re.IGNORECASE),  # s-001
        re.compile(r'(\d+)[-_]?sample', re.IGNORECASE),  # 001-sample
    ]
    
    VERSION_PATTERNS = [
        re.compile(r'v[-_]?(\d+\.?\d*)', re.IGNORECASE),  # v1.0, V-2.5
        re.compile(r'version[-_]?(\d+\.?\d*)', re.IGNORECASE),  # version-1.0
        re.compile(r'rev[-_]?(\d+)', re.IGNORECASE),  # rev1
        re.compile(r'revision[-_]?(\d+)', re.IGNORECASE),  # revision-1
    ]
    
    @staticmethod
    def extract_metadata(file_info: Dict[str, Any]) -> Dict[str, Any]:
        """
        从文件信息中提取元数据
        
        Args:
            file_info: 文件基本信息
            
        Returns:
            包含元数据的增强文件信息
        """
        file_name = file_info['file_name']
        file_name_no_ext = Path(file_name).stem
        
        metadata = {
            **file_info,
            'experiment_date': MetaExtractor._extract_date(file_name_no_ext),
            'experiment_number': MetaExtractor._extract_experiment_number(file_name_no_ext),
            'sample_number': MetaExtractor._extract_sample_number(file_name_no_ext),
            'version': MetaExtractor._extract_version(file_name_no_ext),
            'extraction_status': 'partial' if any([
                MetaExtractor._extract_date(file_name_no_ext) == '未知',
                MetaExtractor._extract_experiment_number(file_name_no_ext) == '未知',
                MetaExtractor._extract_sample_number(file_name_no_ext) == '未知',
                MetaExtractor._extract_version(file_name_no_ext) == '未知'
            ]) else 'complete'
        }
        
        return metadata
    
    @staticmethod
    def _extract_date(text: str) -> str:
        """从文本中提取日期"""
        for pattern in MetaExtractor.DATE_PATTERNS:
            match = pattern.search(text)
            if match:
                groups = match.groups()
                if len(groups) == 3:
                    # 尝试解析日期
                    try:
                        # 检查是否是 yyyy-mm-dd 格式
                        if len(groups[0]) == 4:
                            year, month, day = groups
                        else:
                            # 可能是 dd-mm-yyyy 格式
                            day, month, year = groups
                        
                        # 验证日期有效性
                        date_obj = datetime(int(year), int(month), int(day))
                        return date_obj.strftime('%Y-%m-%d')
                    except (ValueError, IndexError):
                        continue
        
        return '未知'
    
    @staticmethod
    def _extract_experiment_number(text: str) -> str:
        """从文本中提取实验编号"""
        for pattern in MetaExtractor.EXPERIMENT_PATTERNS:
            match = pattern.search(text)
            if match:
                return match.group(1)
        
        return '未知'
    
    @staticmethod
    def _extract_sample_number(text: str) -> str:
        """从文本中提取样本编号"""
        for pattern in MetaExtractor.SAMPLE_PATTERNS:
            match = pattern.search(text)
            if match:
                return match.group(1)
        
        return '未知'
    
    @staticmethod
    def _extract_version(text: str) -> str:
        """从文本中提取版本号"""
        for pattern in MetaExtractor.VERSION_PATTERNS:
            match = pattern.search(text)
            if match:
                return match.group(1)
        
        return '未知'


class IndexGenerator:
    """索引生成器 - 负责生成和导出文件索引"""
    
    @staticmethod
    def generate_index(files: List[Dict[str, Any]], output_path: str, format: str = 'csv') -> bool:
        """
        生成并导出文件索引
        
        Args:
            files: 文件信息列表
            output_path: 输出文件路径
            format: 输出格式 (csv 或 json)
            
        Returns:
            是否成功
        """
        if not files:
            print("警告: 没有文件需要索引")
            return False
        
        try:
            output_path = Path(output_path)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            
            if format.lower() == 'csv':
                return IndexGenerator._export_csv(files, output_path)
            elif format.lower() == 'json':
                return IndexGenerator._export_json(files, output_path)
            else:
                print(f"错误: 不支持的输出格式 '{format}'")
                return False
                
        except Exception as e:
            print(f"错误: 生成索引失败 - {e}")
            return False
    
    @staticmethod
    def _export_csv(files: List[Dict[str, Any]], output_path: Path) -> bool:
        """导出为CSV格式"""
        try:
            if PANDAS_AVAILABLE:
                # 使用pandas导出，支持更复杂的格式
                df = pd.DataFrame(files)
                df.to_csv(output_path, index=False, encoding='utf-8-sig')
            else:
                # 手动导出CSV
                with open(output_path, 'w', newline='', encoding='utf-8-sig') as f:
                    if files:
                        fieldnames = files[0].keys()
                        writer = csv.DictWriter(f, fieldnames=fieldnames)
                        writer.writeheader()
                        writer.writerows(files)
            
            print(f"成功: 索引已导出到 {output_path}")
            return True
        except Exception as e:
            print(f"错误: 导出CSV失败 - {e}")
            return False
    
    @staticmethod
    def _export_json(files: List[Dict[str, Any]], output_path: Path) -> bool:
        """导出为JSON格式"""
        try:
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(files, f, ensure_ascii=False, indent=2)
            
            print(f"成功: 索引已导出到 {output_path}")
            return True
        except Exception as e:
            print(f"错误: 导出JSON失败 - {e}")
            return False


class FileRenamer:
    """文件重命名器 - 支持预览和执行重命名，避免重名覆盖"""
    
    @staticmethod
    def generate_rename_plan(files: List[Dict[str, Any]], rename_pattern: str = None) -> List[Dict[str, Any]]:
        """
        生成重命名计划
        
        Args:
            files: 文件信息列表
            rename_pattern: 重命名模式模板（可选）
            
        Returns:
            重命名计划列表，包含 original_path, original_name, new_name, new_path
        """
        if not rename_pattern:
            # 默认重命名模式: [实验日期]_[实验编号]_[样本编号]_v[版本号].[扩展名]
            rename_pattern = "{date}_{exp}_{sample}_v{version}{ext}"
        
        rename_plan = []
        
        for file_info in files:
            original_path = Path(file_info['original_path'])
            original_name = original_path.name
            extension = original_path.suffix
            
            # 准备模板变量
            template_vars = {
                'date': file_info.get('experiment_date', '未知'),
                'exp': file_info.get('experiment_number', '未知'),
                'sample': file_info.get('sample_number', '未知'),
                'version': file_info.get('version', '未知'),
                'name': original_path.stem,
                'ext': extension
            }
            
            # 生成新文件名
            try:
                new_name = rename_pattern.format(**template_vars)
            except KeyError as e:
                print(f"警告: 重命名模板包含未知变量 {e}，使用原始文件名")
                new_name = original_name
            
            # 确保文件名合法
            new_name = FileRenamer._sanitize_filename(new_name)
            
            # 如果新文件名与原文件名相同，跳过
            if new_name == original_name:
                continue
            
            # 生成新路径
            new_path = original_path.parent / new_name
            
            rename_plan.append({
                'original_path': str(original_path),
                'original_name': original_name,
                'new_name': new_name,
                'new_path': str(new_path),
                'file_size': file_info['file_size'],
                'modified_time': file_info['modified_time']
            })
        
        return rename_plan
    
    @staticmethod
    def _sanitize_filename(filename: str) -> str:
        """清理文件名，移除非法字符"""
        # Windows 文件名非法字符: \ / : * ? " < > |
        invalid_chars = r'[\\/:*?"<>|]'
        sanitized = re.sub(invalid_chars, '_', filename)
        
        # 移除首尾的空格和点
        sanitized = sanitized.strip('. ')
        
        # 确保文件名不为空
        if not sanitized:
            sanitized = 'unnamed_file'
        
        return sanitized
    
    @staticmethod
    def check_rename_conflicts(rename_plan: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
        """
        检查重命名计划中的冲突
        
        Args:
            rename_plan: 重命名计划
            
        Returns:
            冲突字典，键为新路径，值为冲突的重命名项列表
        """
        path_map = defaultdict(list)
        
        for item in rename_plan:
            path_map[item['new_path']].append(item)
        
        # 过滤出有冲突的项
        conflicts = {path: items for path, items in path_map.items() if len(items) > 1}
        
        return conflicts
    
    @staticmethod
    def preview_rename(rename_plan: List[Dict[str, Any]], conflicts: Dict[str, List[Dict[str, Any]]] = None) -> None:
        """
        预览重命名计划
        
        Args:
            rename_plan: 重命名计划
            conflicts: 冲突信息（可选）
        """
        if not rename_plan:
            print("没有需要重命名的文件")
            return
        
        print("\n" + "="*80)
        print("重命名预览")
        print("="*80)
        
        # 显示每个重命名项
        for i, item in enumerate(rename_plan, 1):
            print(f"\n{i}. 原文件名: {item['original_name']}")
            print(f"   新文件名: {item['new_name']}")
            print(f"   原路径: {item['original_path']}")
            print(f"   新路径: {item['new_path']}")
        
        # 显示冲突信息
        if conflicts:
            print("\n" + "!"*80)
            print("警告: 检测到重命名冲突！")
            print("!"*80)
            
            for new_path, items in conflicts.items():
                print(f"\n冲突路径: {new_path}")
                print("涉及的文件:")
                for item in items:
                    print(f"  - {item['original_path']}")
            
            print("\n提示: 这些文件将被跳过，或需要手动处理冲突")
        
        print("\n" + "="*80)
        print(f"总计: {len(rename_plan)} 个文件将被重命名")
        if conflicts:
            print(f"警告: {len(conflicts)} 个冲突需要处理")
        print("="*80)
    
    @staticmethod
    def execute_rename(rename_plan: List[Dict[str, Any]], skip_conflicts: bool = True) -> Tuple[int, int, List[str]]:
        """
        执行重命名
        
        Args:
            rename_plan: 重命名计划
            skip_conflicts: 是否跳过冲突项
            
        Returns:
            (成功数量, 失败数量, 错误信息列表)
        """
        if not rename_plan:
            print("没有需要重命名的文件")
            return (0, 0, [])
        
        # 检查冲突
        conflicts = FileRenamer.check_rename_conflicts(rename_plan)
        
        if conflicts and not skip_conflicts:
            print("错误: 检测到重命名冲突，且未设置跳过冲突")
            return (0, len(rename_plan), ["存在重命名冲突"])
        
        success_count = 0
        fail_count = 0
        errors = []
        
        # 过滤掉冲突项
        if skip_conflicts and conflicts:
            conflict_paths = set(conflicts.keys())
            filtered_plan = [item for item in rename_plan if item['new_path'] not in conflict_paths]
            print(f"跳过 {len(rename_plan) - len(filtered_plan)} 个冲突项")
            rename_plan = filtered_plan
        
        # 执行重命名
        for item in rename_plan:
            original_path = Path(item['original_path'])
            new_path = Path(item['new_path'])
            
            try:
                # 再次检查目标文件是否已存在（防止运行期间有新文件创建）
                if new_path.exists():
                    raise FileExistsError(f"目标文件已存在: {new_path}")
                
                # 执行重命名
                original_path.rename(new_path)
                success_count += 1
                print(f"成功: {item['original_name']} -> {item['new_name']}")
                
            except Exception as e:
                fail_count += 1
                error_msg = f"重命名失败 {item['original_name']}: {e}"
                errors.append(error_msg)
                print(f"错误: {error_msg}")
        
        # 打印结果
        print("\n" + "="*80)
        print("重命名执行结果")
        print("="*80)
        print(f"成功: {success_count} 个文件")
        print(f"失败: {fail_count} 个文件")
        if errors:
            print("\n错误详情:")
            for error in errors:
                print(f"  - {error}")
        
        return (success_count, fail_count, errors)


class DuplicateDetector:
    """重复文件检测器 - 基于文件大小和哈希值检测重复文件"""
    
    @staticmethod
    def detect_duplicates(files: List[Dict[str, Any]], fast_mode: bool = False) -> Dict[str, List[Dict[str, Any]]]:
        """
        检测重复文件
        
        Args:
            files: 文件信息列表
            fast_mode: 快速模式（仅基于文件大小，不计算哈希）
            
        Returns:
            重复文件组，键为文件大小或哈希值，值为重复文件列表
        """
        if not files:
            return {}
        
        # 第一阶段：按文件大小分组
        size_groups = defaultdict(list)
        for file_info in files:
            size = file_info['file_size']
            size_groups[size].append(file_info)
        
        # 过滤出只有一个文件的组（不可能是重复）
        potential_duplicates = {size: items for size, items in size_groups.items() if len(items) > 1}
        
        if not potential_duplicates:
            print("没有发现潜在的重复文件")
            return {}
        
        # 快速模式：仅基于文件大小
        if fast_mode:
            print(f"快速模式：发现 {len(potential_duplicates)} 组潜在重复文件（基于文件大小）")
            return potential_duplicates
        
        # 第二阶段：计算哈希值精确检测
        print(f"正在计算文件哈希值以精确检测重复...")
        hash_groups = defaultdict(list)
        
        for size, items in potential_duplicates.items():
            for file_info in items:
                try:
                    file_hash = DuplicateDetector._calculate_file_hash(file_info['original_path'])
                    hash_groups[file_hash].append(file_info)
                except Exception as e:
                    print(f"警告: 无法计算文件哈希 {file_info['original_path']}: {e}")
        
        # 过滤出真正的重复（哈希值相同的组）
        duplicates = {file_hash: items for file_hash, items in hash_groups.items() if len(items) > 1}
        
        if duplicates:
            print(f"精确模式：发现 {len(duplicates)} 组重复文件（基于哈希值）")
        else:
            print("没有发现精确匹配的重复文件")
        
        return duplicates
    
    @staticmethod
    def _calculate_file_hash(file_path: str, algorithm: str = 'md5', chunk_size: int = 8192) -> str:
        """
        计算文件哈希值
        
        Args:
            file_path: 文件路径
            algorithm: 哈希算法 (md5, sha1, sha256)
            chunk_size: 分块读取大小
            
        Returns:
            哈希值字符串
        """
        hash_algorithms = {
            'md5': hashlib.md5(),
            'sha1': hashlib.sha1(),
            'sha256': hashlib.sha256()
        }
        
        if algorithm not in hash_algorithms:
            algorithm = 'md5'
        
        hash_obj = hash_algorithms[algorithm]
        
        with open(file_path, 'rb') as f:
            while True:
                chunk = f.read(chunk_size)
                if not chunk:
                    break
                hash_obj.update(chunk)
        
        return hash_obj.hexdigest()
    
    @staticmethod
    def report_duplicates(duplicates: Dict[str, List[Dict[str, Any]]], output_path: str = None) -> None:
        """
        报告重复文件
        
        Args:
            duplicates: 重复文件组
            output_path: 输出文件路径（可选）
        """
        if not duplicates:
            print("没有发现重复文件")
            return
        
        print("\n" + "="*80)
        print("重复文件检测报告")
        print("="*80)
        
        # 准备报告数据
        report_data = []
        
        for group_id, files in enumerate(duplicates.values(), 1):
            print(f"\n重复组 #{group_id} ({len(files)} 个文件):")
            print("-" * 40)
            
            group_info = {
                'group_id': group_id,
                'file_count': len(files),
                'files': []
            }
            
            for i, file_info in enumerate(files, 1):
                file_size_mb = file_info['file_size'] / (1024 * 1024)
                print(f"{i}. {file_info['original_path']}")
                print(f"   大小: {file_info['file_size']} 字节 ({file_size_mb:.2f} MB)")
                print(f"   修改时间: {file_info['modified_time']}")
                
                group_info['files'].append({
                    'path': file_info['original_path'],
                    'size': file_info['file_size'],
                    'modified_time': file_info['modified_time']
                })
            
            report_data.append(group_info)
        
        # 计算总节省空间
        total_size = 0
        duplicate_size = 0
        
        for files in duplicates.values():
            # 每组保留一个文件，其余为重复
            if len(files) > 1:
                group_size = files[0]['file_size']
                total_size += group_size * len(files)
                duplicate_size += group_size * (len(files) - 1)
        
        print("\n" + "="*80)
        print("统计信息")
        print("="*80)
        print(f"重复文件组数: {len(duplicates)}")
        print(f"重复文件总数: {sum(len(files) for files in duplicates.values())}")
        print(f"可释放空间: {duplicate_size / (1024 * 1024):.2f} MB ({duplicate_size / (1024 * 1024 * 1024):.2f} GB)")
        
        # 导出报告
        if output_path:
            try:
                output_path = Path(output_path)
                output_path.parent.mkdir(parents=True, exist_ok=True)
                
                with open(output_path, 'w', encoding='utf-8') as f:
                    json.dump(report_data, f, ensure_ascii=False, indent=2)
                
                print(f"\n重复报告已导出到: {output_path}")
            except Exception as e:
                print(f"\n警告: 无法导出重复报告 - {e}")


class ExperimentDataManager:
    """实验数据管理器 - 主类，整合所有功能"""
    
    def __init__(self):
        self.scanner = FileScanner()
        self.extractor = MetaExtractor()
        self.index_generator = IndexGenerator()
        self.renamer = FileRenamer()
        self.duplicate_detector = DuplicateDetector()
    
    def run(self, args):
        """
        运行数据管理器
        
        Args:
            args: 命令行参数
        """
        try:
            # 步骤1: 扫描文件
            print(f"正在扫描目录: {args.directory}")
            files = self.scanner.scan_directory(args.directory, recursive=args.recursive)
            
            if not files:
                print("没有找到支持的文件类型")
                return
            
            print(f"找到 {len(files)} 个支持的文件")
            
            # 步骤2: 提取元信息
            print("正在提取元信息...")
            files_with_metadata = [self.extractor.extract_metadata(file) for file in files]
            
            # 统计提取情况
            complete_count = sum(1 for f in files_with_metadata if f['extraction_status'] == 'complete')
            partial_count = len(files_with_metadata) - complete_count
            
            print(f"元信息提取完成: {complete_count} 个完整, {partial_count} 个部分")
            
            # 步骤3: 生成索引
            if args.output_index:
                print("\n正在生成文件索引...")
                output_format = args.output_format or 'csv'
                self.index_generator.generate_index(
                    files_with_metadata, 
                    args.output_index, 
                    output_format
                )
            
            # 步骤4: 重命名处理
            if args.rename or args.preview_rename:
                print("\n正在生成重命名计划...")
                rename_plan = self.renamer.generate_rename_plan(
                    files_with_metadata, 
                    args.rename_pattern
                )
                
                if rename_plan:
                    conflicts = self.renamer.check_rename_conflicts(rename_plan)
                    
                    if args.preview_rename:
                        self.renamer.preview_rename(rename_plan, conflicts)
                    
                    if args.rename:
                        if conflicts and not args.skip_conflicts:
                            print("错误: 检测到重命名冲突，需要使用 --skip-conflicts 参数跳过冲突")
                        else:
                            print("\n执行重命名...")
                            self.renamer.execute_rename(rename_plan, args.skip_conflicts)
                else:
                    print("没有需要重命名的文件")
            
            # 步骤5: 重复文件检测
            if args.detect_duplicates:
                print("\n正在检测重复文件...")
                duplicates = self.duplicate_detector.detect_duplicates(
                    files_with_metadata, 
                    fast_mode=args.fast_duplicate
                )
                
                if duplicates:
                    self.duplicate_detector.report_duplicates(
                        duplicates, 
                        args.duplicate_report
                    )
            
            print("\n" + "="*80)
            print("处理完成！")
            print("="*80)
            
        except FileNotFoundError as e:
            print(f"错误: {e}")
            print("提示: 请检查目录路径是否正确")
        except NotADirectoryError as e:
            print(f"错误: {e}")
            print("提示: 请提供一个有效的目录路径")
        except PermissionError as e:
            print(f"错误: 权限不足 - {e}")
            print("提示: 请确保您有足够的权限访问指定目录")
        except Exception as e:
            print(f"错误: 处理过程中发生未知错误 - {e}")
            import traceback
            traceback.print_exc()


def create_sample_data(directory: str):
    """
    创建示例数据用于测试
    
    Args:
        directory: 示例数据目录
    """
    try:
        sample_dir = Path(directory)
        sample_dir.mkdir(parents=True, exist_ok=True)
        
        # 创建一些示例文件
        sample_files = [
            ("20230115_exp001_sample001_v1.0.csv", "实验数据1"),
            ("2023-01-16_exp_002_sample_002_v2.0.txt", "实验数据2"),
            ("exp003_20230117_sample003.json", "实验数据3"),
            ("test_004_20230118_s004_v1.5.xlsx", "实验数据4"),
            ("sample005_exp005_2023-01-19.png", "实验数据5"),
            ("unknown_file.csv", "未知格式文件"),
            ("exp006_sample006.csv", "缺少日期文件"),
            ("20230120_sample007.csv", "缺少实验编号文件"),
        ]
        
        print(f"正在创建示例数据到: {sample_dir}")
        
        for file_name, content in sample_files:
            file_path = sample_dir / file_name
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(f"这是一个示例文件: {file_name}\n")
                f.write(f"内容: {content}\n")
                f.write(f"创建时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
            
            print(f"  创建: {file_name}")
        
        # 创建一些重复文件用于测试
        duplicate_dir = sample_dir / "duplicates"
        duplicate_dir.mkdir(exist_ok=True)
        
        # 创建重复文件
        original_file = sample_dir / sample_files[0][0]
        duplicate1 = duplicate_dir / "duplicate_1.csv"
        duplicate2 = duplicate_dir / "duplicate_2.csv"
        
        # 复制文件内容
        with open(original_file, 'r', encoding='utf-8') as f:
            content = f.read()
        
        with open(duplicate1, 'w', encoding='utf-8') as f:
            f.write(content)
        
        with open(duplicate2, 'w', encoding='utf-8') as f:
            f.write(content)
        
        print(f"  创建重复文件: {duplicate1.name}, {duplicate2.name}")
        
        print("\n示例数据创建完成！")
        print(f"示例目录: {sample_dir}")
        print("\n您可以使用以下命令测试工具:")
        print(f"  python data_manager.py --directory \"{sample_dir}\" --output-index index.csv --detect-duplicates")
        print(f"  python data_manager.py --directory \"{sample_dir}\" --preview-rename")
        print(f"  python data_manager.py --directory \"{sample_dir}\" --help")
        
    except Exception as e:
        print(f"错误: 创建示例数据失败 - {e}")
        import traceback
        traceback.print_exc()


def main():
    """主函数 - 解析命令行参数并执行"""
    parser = argparse.ArgumentParser(
        description='实验数据管理工具 - 用于整理、索引、重命名和检测重复的实验数据文件',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog='''
使用示例:
  # 基本扫描和索引生成
  python data_manager.py --directory ./data --output-index index.csv
  
  # 递归扫描并检测重复文件
  python data_manager.py --directory ./data --recursive --detect-duplicates --duplicate-report duplicates.json
  
  # 预览重命名（不实际执行）
  python data_manager.py --directory ./data --preview-rename
  
  # 执行重命名，跳过冲突
  python data_manager.py --directory ./data --rename --skip-conflicts
  
  # 使用自定义重命名模式
  python data_manager.py --directory ./data --preview-rename --rename-pattern "{date}_exp{exp}_sample{sample}{ext}"
  
  # 创建示例数据
  python data_manager.py --create-sample ./sample_data
        '''
    )
    
    # 必需参数
    parser.add_argument('--directory', '-d', type=str, 
                        help='要扫描的目录路径')
    
    # 扫描选项
    parser.add_argument('--recursive', '-r', action='store_true', default=True,
                        help='递归扫描子目录（默认: True）')
    parser.add_argument('--no-recursive', action='store_false', dest='recursive',
                        help='不递归扫描子目录')
    
    # 索引生成选项
    parser.add_argument('--output-index', '-o', type=str,
                        help='输出索引文件路径（如 index.csv 或 index.json）')
    parser.add_argument('--output-format', '-f', type=str, choices=['csv', 'json'],
                        help='输出格式（自动根据文件扩展名推断）')
    
    # 重命名选项
    parser.add_argument('--preview-rename', '-p', action='store_true',
                        help='预览重命名计划（不实际执行）')
    parser.add_argument('--rename', '-rn', action='store_true',
                        help='执行重命名操作')
    parser.add_argument('--rename-pattern', '-rp', type=str,
                        help='重命名模式模板（默认: "{date}_{exp}_{sample}_v{version}{ext}"）')
    parser.add_argument('--skip-conflicts', '-sc', action='store_true',
                        help='跳过重命名冲突的文件')
    
    # 重复检测选项
    parser.add_argument('--detect-duplicates', '-dd', action='store_true',
                        help='检测重复文件')
    parser.add_argument('--fast-duplicate', '-fd', action='store_true',
                        help='快速重复检测（仅基于文件大小）')
    parser.add_argument('--duplicate-report', '-dr', type=str,
                        help='重复文件报告输出路径（JSON格式）')
    
    # 其他选项
    parser.add_argument('--create-sample', '-cs', type=str,
                        help='创建示例数据到指定目录，用于测试')
    parser.add_argument('--verbose', '-v', action='store_true',
                        help='显示详细输出')
    
    # 解析参数
    args = parser.parse_args()
    
    # 检查是否需要创建示例数据
    if args.create_sample:
        create_sample_data(args.create_sample)
        return
    
    # 检查必需参数
    if not args.directory:
        parser.error('需要提供 --directory 参数指定要扫描的目录')
    
    # 检查目录是否存在
    directory_path = Path(args.directory)
    if not directory_path.exists():
        print(f"错误: 目录不存在: {args.directory}")
        print("提示: 请检查目录路径是否正确，或使用 --create-sample 创建示例数据")
        return
    
    if not directory_path.is_dir():
        print(f"错误: 路径不是目录: {args.directory}")
        return
    
    # 创建管理器并运行
    manager = ExperimentDataManager()
    manager.run(args)


if __name__ == '__main__':
    main()
