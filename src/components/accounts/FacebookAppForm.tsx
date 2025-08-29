import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Facebook, Save, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface FacebookAppFormProps {
  onSuccess?: () => void;
}

const FacebookAppForm = ({ onSuccess }: FacebookAppFormProps) => {
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [appName, setAppName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("You must be logged in to add Facebook app credentials");
      }

      const { error } = await supabase
        .from('user_facebook_apps')
        .insert({
          user_id: user.id,
          app_id: appId.trim(),
          app_secret: appSecret.trim(),
          access_token: accessToken.trim(),
          app_name: appName.trim() || null,
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Facebook app credentials saved successfully",
      });

      // Clear form
      setAppId("");
      setAppSecret("");
      setAccessToken("");
      setAppName("");

      onSuccess?.();
    } catch (error) {
      console.error('Error saving Facebook app credentials:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save credentials",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testConnection = async () => {
    if (!accessToken.trim()) {
      toast({
        title: "Error",
        description: "Please enter an access token first",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      // Test the access token by making a simple Facebook API call
      const response = await fetch(
        `https://graph.facebook.com/me?access_token=${accessToken.trim()}`
      );
      const data = await response.json();

      if (data.error) {
        throw new Error(data.error.message || "Invalid access token");
      }

      toast({
        title: "Success",
        description: `Connected to Facebook as ${data.name}`,
      });
    } catch (error) {
      console.error('Error testing connection:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to test connection",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Facebook className="w-5 h-5 text-primary" />
          <CardTitle>Add Your Facebook App</CardTitle>
        </div>
        <CardDescription>
          Enter your own Facebook app credentials to connect accounts and fetch posts/comments
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Alert className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Due to Facebook's API restrictions, you need to create your own Facebook app. 
            Visit the <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Facebook Developers portal</a> to create an app and get these credentials.
          </AlertDescription>
        </Alert>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="appName">App Name (Optional)</Label>
            <Input
              id="appName"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="e.g., My Instagram Bot App"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="appId">Facebook App ID *</Label>
            <Input
              id="appId"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              placeholder="Enter your Facebook App ID"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="appSecret">Facebook App Secret *</Label>
            <Input
              id="appSecret"
              type="password"
              value={appSecret}
              onChange={(e) => setAppSecret(e.target.value)}
              placeholder="Enter your Facebook App Secret"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="accessToken">User Access Token *</Label>
            <Textarea
              id="accessToken"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="Enter your long-lived user access token"
              className="min-h-[80px]"
              required
            />
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={testConnection}
              disabled={isLoading || !accessToken.trim()}
            >
              Test Connection
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !appId.trim() || !appSecret.trim() || !accessToken.trim()}
              className="flex-1"
            >
              <Save className="w-4 h-4 mr-2" />
              {isLoading ? "Saving..." : "Save Credentials"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default FacebookAppForm;