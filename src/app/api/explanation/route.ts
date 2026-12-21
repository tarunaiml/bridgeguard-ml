import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    
    // Call the Python ML backend
    const FLASK_URL = process.env.FLASK_API_URL || 'http://127.0.0.1:5000';
    const response = await fetch(`${FLASK_URL}/api/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({
      status: "UNAVAILABLE",
      message: "The prediction service is unavailable."
    }, { status: 503 });
  }
}
