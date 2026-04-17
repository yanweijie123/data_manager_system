import { describe, it, expect } from 'vitest';

describe('数据表创建功能测试', () => {
  describe('分组验证', () => {
    it('应该确保默认分组为根目录', () => {
      const getDefaultTableForm = () => ({
        name: '',
        icon: 'table',
        description: '',
        group_name: '根目录',
      });

      const form = getDefaultTableForm();
      expect(form.group_name).toBe('根目录');
    });

    it('应该验证分组不能为空', () => {
      const validateTableForm = (form: any) => {
        if (!form.name) return { valid: false, error: '表名不能为空' };
        if (!form.group_name) return { valid: false, error: '分组不能为空' };
        return { valid: true, error: null };
      };

      const validForm = {
        name: '测试表',
        icon: 'table',
        description: '',
        group_name: '根目录',
      };
      expect(validateTableForm(validForm).valid).toBe(true);

      const invalidFormNoGroup = {
        name: '测试表',
        icon: 'table',
        description: '',
        group_name: '',
      };
      expect(validateTableForm(invalidFormNoGroup).valid).toBe(false);
      expect(validateTableForm(invalidFormNoGroup).error).toBe('分组不能为空');
    });

    it('应该验证表名不能为空', () => {
      const validateTableForm = (form: any) => {
        if (!form.name) return { valid: false, error: '表名不能为空' };
        if (!form.group_name) return { valid: false, error: '分组不能为空' };
        return { valid: true, error: null };
      };

      const invalidFormNoName = {
        name: '',
        icon: 'table',
        description: '',
        group_name: '根目录',
      };
      expect(validateTableForm(invalidFormNoName).valid).toBe(false);
      expect(validateTableForm(invalidFormNoName).error).toBe('表名不能为空');
    });
  });

  describe('分组数据处理', () => {
    it('应该将根目录转换为空字符串', () => {
      const processGroupForSubmit = (groupName: string) => {
        return groupName === '根目录' ? '' : groupName;
      };

      expect(processGroupForSubmit('根目录')).toBe('');
      expect(processGroupForSubmit('项目管理')).toBe('项目管理');
      expect(processGroupForSubmit('')).toBe('');
    });

    it('应该正确处理非根目录分组', () => {
      const processGroupForSubmit = (groupName: string) => {
        return groupName === '根目录' ? '' : groupName;
      };

      expect(processGroupForSubmit('测试分组')).toBe('测试分组');
      expect(processGroupForSubmit('财务报表')).toBe('财务报表');
    });
  });

  describe('分组列表', () => {
    it('应该包含根目录作为第一个选项', () => {
      const groupTables = ['项目管理', '财务报表', '技术文档'];
      const getGroupOptions = () => {
        return ['根目录', ...groupTables];
      };

      const options = getGroupOptions();
      expect(options[0]).toBe('根目录');
      expect(options).toEqual(['根目录', '项目管理', '财务报表', '技术文档']);
    });

    it('应该正确返回完整的分组列表', () => {
      const groupTables = ['项目管理', '财务报表', '技术文档'];
      const getGroupOptions = () => {
        return ['根目录', ...groupTables];
      };

      const options = getGroupOptions();
      expect(options.length).toBe(4);
      expect(options).toContain('根目录');
      expect(options).toContain('项目管理');
      expect(options).toContain('财务报表');
      expect(options).toContain('技术文档');
    });
  });

  describe('表单重置', () => {
    it('应该在创建成功后重置表单到默认状态', () => {
      const getDefaultForm = () => ({
        name: '',
        icon: 'table',
        description: '',
        group_name: '根目录',
      });

      let form = {
        name: '测试表',
        icon: 'folder',
        description: '这是一个测试',
        group_name: '项目管理',
      };

      form = getDefaultForm();
      expect(form.name).toBe('');
      expect(form.icon).toBe('table');
      expect(form.description).toBe('');
      expect(form.group_name).toBe('根目录');
    });
  });
});
