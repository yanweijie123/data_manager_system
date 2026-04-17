'use client';

import { useEffect, useState, useCallback } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Bold, Italic, List, Link2, Heading2, Quote, Code } from 'lucide-react';

interface SimpleEditorProps {
  initialContent: any[];
  onChange: (content: any[]) => void;
}

// 简单的 Markdown 编辑器
export default function SimpleEditor({ initialContent, onChange }: SimpleEditorProps) {
  const [content, setContent] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 将 BlockNote 格式转换为简单文本
  useEffect(() => {
    if (initialContent && initialContent.length > 0) {
      try {
        const text = initialContent
          .map((block: any) => {
            if (block.type === 'paragraph' && block.content) {
              return block.content
                .map((c: any) => (typeof c === 'string' ? c : c.text || ''))
                .join('');
            }
            return '';
          })
          .join('\n\n');
        setContent(text);
      } catch (e) {
        console.error('Failed to convert content', e);
        setContent('');
      }
    }
  }, [initialContent]);

  const handleChange = useCallback(
    (newContent: string) => {
      setContent(newContent);
      // 将文本转换为 BlockNote 兼容格式
      const blocks = newContent
        .split('\n\n')
        .filter(p => p.trim())
        .map(p => ({
          type: 'paragraph',
          content: [{ type: 'text', text: p, styles: {} }],
        }));
      onChange(blocks);
    },
    [onChange]
  );

  const insertFormat = useCallback(
    (format: string) => {
      const textarea = document.querySelector('textarea');
      if (!textarea) return;
      
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selectedText = content.substring(start, end);
      let newText = '';
      let cursorOffset = 0;

      switch (format) {
        case 'bold':
          newText = `**${selectedText || '粗体文本'}**`;
          cursorOffset = selectedText ? 0 : -2;
          break;
        case 'italic':
          newText = `*${selectedText || '斜体文本'}*`;
          cursorOffset = selectedText ? 0 : -1;
          break;
        case 'heading':
          newText = `## ${selectedText || '标题'}`;
          break;
        case 'list':
          newText = `- ${selectedText || '列表项'}`;
          break;
        case 'quote':
          newText = `> ${selectedText || '引用文本'}`;
          break;
        case 'code':
          newText = `\`\`\`\n${selectedText || '代码'}\n\`\`\``;
          break;
        case 'link':
          newText = `[${selectedText || '链接文本'}](url)`;
          break;
        default:
          newText = selectedText;
      }

      const newContent =
        content.substring(0, start) + newText + content.substring(end);
      handleChange(newContent);

      // 设置光标位置
      setTimeout(() => {
        textarea.focus();
        const newCursorPos = start + newText.length + cursorOffset;
        textarea.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);
    },
    [content, handleChange]
  );

  if (!mounted) {
    return (
      <div className="min-h-[400px] flex items-center justify-center text-muted-foreground">
        加载编辑器...
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* 工具栏 */}
      <div className="flex flex-wrap gap-1 p-2 border-b bg-muted/30">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('heading')}
          title="标题"
        >
          <Heading2 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('bold')}
          title="粗体"
        >
          <Bold className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('italic')}
          title="斜体"
        >
          <Italic className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('list')}
          title="列表"
        >
          <List className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('quote')}
          title="引用"
        >
          <Quote className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('code')}
          title="代码"
        >
          <Code className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => insertFormat('link')}
          title="链接"
        >
          <Link2 className="h-4 w-4" />
        </Button>
      </div>

      {/* 编辑器 */}
      <Textarea
        value={content}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="开始编辑...&#10;&#10;支持 Markdown 格式：&#10;- **粗体**&#10;- *斜体*&#10;- ## 标题&#10;- - 列表&#10;- > 引用&#10;- ```代码```"
        className="min-h-[400px] font-mono text-sm resize-none border-0 focus-visible:ring-0 p-4"
      />

      {/* 预览 */}
      {content && (
        <div className="border-t pt-4">
          <p className="text-sm text-muted-foreground mb-2">预览</p>
          <div className="prose prose-sm max-w-none p-4 border rounded-lg bg-muted/30">
            {content.split('\n\n').map((paragraph, i) => (
              <p key={i} className="mb-4 last:mb-0">
                {paragraph.split('\n').map((line, j) => (
                  <span key={j}>
                    {line}
                    {j < paragraph.split('\n').length - 1 && <br />}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
