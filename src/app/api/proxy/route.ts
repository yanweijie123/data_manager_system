import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

async function proxyRequest(
  request: NextRequest,
  method: string
) {
  const path = request.nextUrl.searchParams.get('path') || '';
  const searchParams = new URLSearchParams(request.nextUrl.search);
  searchParams.delete('path');
  
  const queryString = searchParams.toString();
  const apiPath = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : '/' + path}`;
  const url = `${API_BASE_URL}${apiPath}${queryString ? '?' + queryString : ''}`;
  
  const headers: HeadersInit = {};
  
  const authHeader = request.headers.get('Authorization');
  if (authHeader) {
    headers['Authorization'] = authHeader;
  }
  
  const contentType = request.headers.get('content-type') || '';
  const isFormData = contentType.includes('multipart/form-data');
  
  const fetchOptions: RequestInit = {
    method,
    headers,
  };
  
  if (method !== 'GET' && method !== 'DELETE') {
    try {
      if (isFormData) {
        const formData = await request.formData();
        fetchOptions.body = formData;
      } else {
        const body = await request.json();
        fetchOptions.body = JSON.stringify(body);
        headers['Content-Type'] = 'application/json';
      }
    } catch {
      // No body
    }
  }
  
  try {
    const response = await fetch(url, fetchOptions);
    
    // 处理空响应
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      // 非 JSON 响应，返回原始文本
      const text = await response.text();
      return new NextResponse(text, { 
        status: response.status,
        headers: { 'Content-Type': contentType || 'text/plain' }
      });
    }
    
    // 尝试解析 JSON
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text };
    }
    
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to backend' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return proxyRequest(request, 'GET');
}

export async function POST(request: NextRequest) {
  return proxyRequest(request, 'POST');
}

export async function PUT(request: NextRequest) {
  return proxyRequest(request, 'PUT');
}

export async function DELETE(request: NextRequest) {
  return proxyRequest(request, 'DELETE');
}
