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
                    <h5 className="font-medium mb-2">Step 1: Sign Up or Login</h5>
                    <div className="bg-muted p-4 rounded-lg">
                      <pre className="text-sm overflow-x-auto">{`// Sign up a new user
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'yourpassword'
});

// Or login existing user
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'yourpassword'
});`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 2: Get the JWT Token from Session</h5>
                    <div className="bg-muted p-4 rounded-lg">
                      <pre className="text-sm overflow-x-auto">{`// Get current session and extract JWT token
const { data: { session } } = await supabase.auth.getSession();
const jwtToken = session?.access_token;

console.log('Your JWT Token:', jwtToken);

// Alternative: Listen for auth state changes
supabase.auth.onAuthStateChange((event, session) => {
  if (session) {
    const jwtToken = session.access_token;
    console.log('JWT Token:', jwtToken);
  }
});`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 3: Use Token in API Calls</h5>
                    <div className="bg-muted p-4 rounded-lg">
                      <pre className="text-sm overflow-x-auto">{`// Example: Using the token to create a campaign
const createCampaign = async (campaignData) => {
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session) {
    throw new Error('User not authenticated');
  }

  const response = await fetch('${apiUrl}', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': \`Bearer \${session.access_token}\`
    },
    body: JSON.stringify(campaignData)
  });

  return response.json();
};`}</pre>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Step 4: Token Refresh (Automatic)</h5>
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
                      <p className="text-sm text-yellow-800 dark:text-yellow-200">
                        <strong>Important:</strong> JWT tokens expire after 1 hour. The Supabase client automatically refreshes them, 
                        but always get a fresh token before making API calls by calling <code>supabase.auth.getSession()</code>.
                      </p>
                    </div>
                  </div>

                  <div>
                    <h5 className="font-medium mb-2">Complete Example with Error Handling</h5>
                    <div className="bg-muted p-4 rounded-lg relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(`// Complete authentication flow
import { supabase } from '@/integrations/supabase/client';

const authenticateAndCreateCampaign = async (email, password, campaignData) => {
  try {
    // Step 1: Login
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) {
      throw new Error(\`Authentication failed: \${authError.message}\`);
    }

    // Step 2: Get fresh session
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      throw new Error('Failed to get session');
    }

    // Step 3: Make API call with JWT token
    const response = await fetch('${apiUrl}', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': \`Bearer \${session.access_token}\`
      },
      body: JSON.stringify(campaignData)
    });

    if (!response.ok) {
      throw new Error(\`API call failed: \${response.status}\`);
    }

    const result = await response.json();
    return result;

  } catch (error) {
    console.error('Error:', error.message);
    throw error;
  }
};`)}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="text-sm overflow-x-auto">{`// Complete authentication flow
import { supabase } from '@/integrations/supabase/client';

const authenticateAndCreateCampaign = async (email, password, campaignData) => {
  try {
    // Step 1: Login
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) {
      throw new Error(\`Authentication failed: \${authError.message}\`);
    }

    // Step 2: Get fresh session
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      throw new Error('Failed to get session');
    }

    // Step 3: Make API call with JWT token
    const response = await fetch('${apiUrl}', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': \`Bearer \${session.access_token}\`
      },
      body: JSON.stringify(campaignData)
    });

    if (!response.ok) {
      throw new Error(\`API call failed: \${response.status}\`);
    }

    const result = await response.json();
    return result;

  } catch (error) {
    console.error('Error:', error.message);
    throw error;
  }
};`}</pre>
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