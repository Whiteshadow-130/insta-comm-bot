import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "@/components/layout/Sidebar";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, Key, Code, BookOpen } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const ApiDocs = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
      setLoading(false);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session?.user) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Code copied to clipboard",
    });
  };

  const apiUrl = `https://jtqnuibzmeqwyzckcpuf.supabase.co/functions/v1/create-campaign`;

  const examplePayload = `{
  "name": "My Campaign",
  "platform": "instagram",
  "post_url": "https://instagram.com/p/example",
  "post_id": "123456789",
  "template": "Hi {{name}}, thanks for your comment!",
  "connected_account_id": "uuid-of-connected-account"
}`;

  const curlExample = `curl -X POST \\
  ${apiUrl} \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \\
  -d '${examplePayload}'`;

  const jsExample = `// Using fetch
const response = await fetch('${apiUrl}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_JWT_TOKEN'
  },
  body: JSON.stringify(${examplePayload})
});

const result = await response.json();
console.log(result);`;

  const pythonExample = `import requests

url = "${apiUrl}"
headers = {
    "Content-Type": "application/json",
    "Authorization": "Bearer YOUR_JWT_TOKEN"
}
data = ${examplePayload}

response = requests.post(url, json=data, headers=headers)
result = response.json()
print(result)`;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <div className="p-6 max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <BookOpen className="w-8 h-8 text-primary" />
            <div>
              <h1 className="text-3xl font-bold">API Documentation</h1>
              <p className="text-muted-foreground">Create campaigns programmatically using our REST API</p>
            </div>
          </div>

          {/* Authentication */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="w-5 h-5" />
                Authentication
              </CardTitle>
              <CardDescription>
                All API requests require authentication using JWT tokens from Supabase Auth
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted p-4 rounded-lg">
                <p className="text-sm font-medium mb-2">Authorization Header:</p>
                <code className="text-sm">Authorization: Bearer YOUR_JWT_TOKEN</code>
              </div>

              <div>
                <h4 className="font-semibold mb-3">How to Get Your JWT Token</h4>
                <div className="space-y-4">
                  <div>
                    <h5 className="font-medium mb-2">Step 1: Sign Up a New User</h5>
                    <div className="bg-muted p-4 rounded-lg relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(`curl -X POST \\
  https://jtqnuibzmeqwyzckcpuf.supabase.co/auth/v1/signup \\
  -H "Content-Type: application/json" \\
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ" \\
  -d '{
    "email": "user@example.com",
    "password": "yourpassword"
  }'`)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="text-sm overflow-x-auto">{`curl -X POST \\
  https://jtqnuibzmeqwyzckcpuf.supabase.co/auth/v1/signup \\
  -H "Content-Type: application/json" \\
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ" \\
  -d '{
    "email": "user@example.com",
    "password": "yourpassword"
  }'`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 2: Login to Get JWT Token</h5>
                    <div className="bg-muted p-4 rounded-lg relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(`curl -X POST \\
  https://jtqnuibzmeqwyzckcpuf.supabase.co/auth/v1/token?grant_type=password \\
  -H "Content-Type: application/json" \\
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ" \\
  -d '{
    "email": "user@example.com",
    "password": "yourpassword"
  }'`)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="text-sm overflow-x-auto">{`curl -X POST \\
  https://jtqnuibzmeqwyzckcpuf.supabase.co/auth/v1/token?grant_type=password \\
  -H "Content-Type: application/json" \\
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ" \\
  -d '{
    "email": "user@example.com",
    "password": "yourpassword"
  }'`}</pre>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      Response will contain <code>access_token</code> - this is your JWT token.
                    </p>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 3: Extract JWT Token from Response</h5>
                    <div className="bg-muted p-4 rounded-lg">
                      <pre className="text-sm overflow-x-auto">{`# Login response example:
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "refresh_token": "...",
  "user": { ... }
}

# Copy the "access_token" value to use in API calls`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 4: Use JWT Token in Campaign API</h5>
                    <div className="bg-muted p-4 rounded-lg relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(`curl -X POST \\
  ${apiUrl} \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN_HERE" \\
  -d '{
    "name": "My Campaign",
    "platform": "instagram",
    "post_url": "https://instagram.com/p/example",
    "post_id": "123456789",
    "template": "Hi {{name}}, thanks for your comment!",
    "connected_account_id": "uuid-of-connected-account"
  }'`)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="text-sm overflow-x-auto">{`curl -X POST \\
  ${apiUrl} \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN_HERE" \\
  -d '{
    "name": "My Campaign",
    "platform": "instagram",
    "post_url": "https://instagram.com/p/example",
    "post_id": "123456789",
    "template": "Hi {{name}}, thanks for your comment!",
    "connected_account_id": "uuid-of-connected-account"
  }'`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 5: Refresh Token (When Expired)</h5>
                    <div className="bg-muted p-4 rounded-lg relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(`curl -X POST \\
  https://jtqnuibzmeqwyzckcpuf.supabase.co/auth/v1/token?grant_type=refresh_token \\
  -H "Content-Type: application/json" \\
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ" \\
  -d '{
    "refresh_token": "YOUR_REFRESH_TOKEN_HERE"
  }'`)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="text-sm overflow-x-auto">{`curl -X POST \\
  https://jtqnuibzmeqwyzckcpuf.supabase.co/auth/v1/token?grant_type=refresh_token \\
  -H "Content-Type: application/json" \\
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ" \\
  -d '{
    "refresh_token": "YOUR_REFRESH_TOKEN_HERE"
  }'`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Complete Bash Script Example</h5>
                    <div className="bg-muted p-4 rounded-lg relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(`#!/bin/bash

# Set your credentials
EMAIL="user@example.com"
PASSWORD="yourpassword"
SUPABASE_URL="https://jtqnuibzmeqwyzckcpuf.supabase.co"
SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ"

# Step 1: Login and get JWT token
echo "Logging in..."
AUTH_RESPONSE=$(curl -s -X POST \\
  "$SUPABASE_URL/auth/v1/token?grant_type=password" \\
  -H "Content-Type: application/json" \\
  -H "apikey: $SUPABASE_ANON_KEY" \\
  -d "{
    \\"email\\": \\"$EMAIL\\",
    \\"password\\": \\"$PASSWORD\\"
  }")

# Extract JWT token
JWT_TOKEN=$(echo $AUTH_RESPONSE | jq -r '.access_token')

if [ "$JWT_TOKEN" = "null" ]; then
  echo "Login failed: $AUTH_RESPONSE"
  exit 1
fi

echo "Login successful! JWT Token: $JWT_TOKEN"

# Step 2: Create campaign using JWT token
echo "Creating campaign..."
CAMPAIGN_RESPONSE=$(curl -s -X POST \\
  "$SUPABASE_URL/functions/v1/create-campaign" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $JWT_TOKEN" \\
  -d '{
    "name": "My Campaign",
    "platform": "instagram", 
    "post_url": "https://instagram.com/p/example",
    "post_id": "123456789",
    "template": "Hi {{name}}, thanks for your comment!"
  }')

echo "Campaign creation response: $CAMPAIGN_RESPONSE"`)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="text-sm overflow-x-auto">{`#!/bin/bash

# Set your credentials
EMAIL="user@example.com"
PASSWORD="yourpassword"
SUPABASE_URL="https://jtqnuibzmeqwyzckcpuf.supabase.co"
SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp0cW51aWJ6bWVxd3l6Y2tjcHVmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxMDEzMDgsImV4cCI6MjA3MTY3NzMwOH0.dtjlHGGVQRXRCnoK0Yjf8kBvcYDe4huetdMEMf7VfvQ"

# Step 1: Login and get JWT token
echo "Logging in..."
AUTH_RESPONSE=$(curl -s -X POST \\
  "$SUPABASE_URL/auth/v1/token?grant_type=password" \\
  -H "Content-Type: application/json" \\
  -H "apikey: $SUPABASE_ANON_KEY" \\
  -d "{
    \\"email\\": \\"$EMAIL\\",
    \\"password\\": \\"$PASSWORD\\"
  }")

# Extract JWT token
JWT_TOKEN=$(echo $AUTH_RESPONSE | jq -r '.access_token')

if [ "$JWT_TOKEN" = "null" ]; then
  echo "Login failed: $AUTH_RESPONSE"
  exit 1
fi

echo "Login successful! JWT Token: $JWT_TOKEN"

# Step 2: Create campaign using JWT token
echo "Creating campaign..."
CAMPAIGN_RESPONSE=$(curl -s -X POST \\
  "$SUPABASE_URL/functions/v1/create-campaign" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $JWT_TOKEN" \\
  -d '{
    "name": "My Campaign",
    "platform": "instagram", 
    "post_url": "https://instagram.com/p/example",
    "post_id": "123456789",
    "template": "Hi {{name}}, thanks for your comment!"
  }')

echo "Campaign creation response: $CAMPAIGN_RESPONSE"`}</pre>
                    </div>
                  </div>

                  <div>
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
                      <p className="text-sm text-yellow-800 dark:text-yellow-200">
                        <strong>Important Notes:</strong><br/>
                        • JWT tokens expire after 1 hour - use refresh token to get new ones<br/>
                        • Save the refresh_token from login response for token renewal<br/>
                        • Always handle authentication errors in your scripts<br/>
                        • The bash script example requires <code>jq</code> for JSON parsing
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Create Campaign Endpoint */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="w-5 h-5" />
                Create Campaign
              </CardTitle>
              <CardDescription>
                Create a new campaign for automated comment handling
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">POST</Badge>
                <code className="text-sm bg-muted px-2 py-1 rounded">{apiUrl}</code>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Request Body Parameters:</h4>
                <div className="space-y-2 text-sm">
                  <div className="grid grid-cols-3 gap-4 py-2 border-b">
                    <span className="font-medium">Parameter</span>
                    <span className="font-medium">Type</span>
                    <span className="font-medium">Description</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 py-2">
                    <code>name</code>
                    <span>string</span>
                    <span>Campaign name (required)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 py-2">
                    <code>platform</code>
                    <span>string</span>
                    <span>Social platform (required)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 py-2">
                    <code>post_url</code>
                    <span>string</span>
                    <span>URL of the post (required)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 py-2">
                    <code>post_id</code>
                    <span>string</span>
                    <span>Platform post ID (required)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 py-2">
                    <code>template</code>
                    <span>string</span>
                    <span>Message template (required)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 py-2">
                    <code>connected_account_id</code>
                    <span>string</span>
                    <span>Connected account UUID (optional)</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Example Request:</h4>
                <div className="bg-muted p-4 rounded-lg relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(examplePayload)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <pre className="text-sm overflow-x-auto">{examplePayload}</pre>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Response:</h4>
                <div className="bg-muted p-4 rounded-lg">
                  <pre className="text-sm">{`{
  "success": true,
  "campaign": {
    "id": "uuid",
    "name": "My Campaign",
    "platform": "instagram",
    "post_url": "https://instagram.com/p/example",
    "post_id": "123456789",
    "template": "Hi {{name}}, thanks for your comment!",
    "status": "active",
    "user_id": "uuid",
    "created_at": "2024-01-01T00:00:00.000Z"
  },
  "message": "Campaign created successfully"
}`}</pre>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Code Examples */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Code Examples</CardTitle>
              <CardDescription>Implementation examples in different programming languages</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-semibold mb-2">cURL</h4>
                <div className="bg-muted p-4 rounded-lg relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(curlExample)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <pre className="text-sm overflow-x-auto">{curlExample}</pre>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">JavaScript</h4>
                <div className="bg-muted p-4 rounded-lg relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(jsExample)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <pre className="text-sm overflow-x-auto">{jsExample}</pre>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">Python</h4>
                <div className="bg-muted p-4 rounded-lg relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(pythonExample)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <pre className="text-sm overflow-x-auto">{pythonExample}</pre>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Error Codes */}
          <Card>
            <CardHeader>
              <CardTitle>Error Codes</CardTitle>
              <CardDescription>Common error responses and their meanings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="grid grid-cols-3 gap-4 py-2 border-b font-medium">
                  <span>Status Code</span>
                  <span>Error</span>
                  <span>Description</span>
                </div>
                <div className="grid grid-cols-3 gap-4 py-2">
                  <Badge variant="destructive">400</Badge>
                  <span>Bad Request</span>
                  <span>Missing required fields</span>
                </div>
                <div className="grid grid-cols-3 gap-4 py-2">
                  <Badge variant="destructive">401</Badge>
                  <span>Unauthorized</span>
                  <span>Invalid or missing JWT token</span>
                </div>
                <div className="grid grid-cols-3 gap-4 py-2">
                  <Badge variant="destructive">405</Badge>
                  <span>Method Not Allowed</span>
                  <span>Only POST method is supported</span>
                </div>
                <div className="grid grid-cols-3 gap-4 py-2">
                  <Badge variant="destructive">500</Badge>
                  <span>Internal Server Error</span>
                  <span>Server error occurred</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default ApiDocs;