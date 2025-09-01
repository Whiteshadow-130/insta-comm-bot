import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { 
  User, 
  Bell, 
  Shield, 
  Database, 
  Key, 
  Save,
  AlertTriangle,
  Trash2
} from "lucide-react";

const SettingsPage = () => {
  const [profile, setProfile] = useState({ display_name: '' });
  const [notifications, setNotifications] = useState({
    email_campaigns: true,
    email_responses: true,
    browser_notifications: false,
    daily_reports: true
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setProfile({ display_name: data.display_name || '' });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast({
        title: "Error",
        description: "Failed to load profile settings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('profiles')
        .upsert({
          user_id: user.id,
          display_name: profile.display_name,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Profile updated successfully",
      });
    } catch (error) {
      console.error('Error saving profile:', error);
      toast({
        title: "Error",
        description: "Failed to save profile",
        variant: "destructive",
      });
    }
  };

  const clearAllData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Delete user's campaigns, messages, events, and connected accounts
      await Promise.all([
        supabase.from('campaigns').delete().eq('user_id', user.id),
        supabase.from('connected_accounts').delete().eq('user_id', user.id),
        supabase.from('social_posts').delete().eq('user_id', user.id)
      ]);

      toast({
        title: "Success",
        description: "All data cleared successfully",
      });
    } catch (error) {
      console.error('Error clearing data:', error);
      toast({
        title: "Error",
        description: "Failed to clear data",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-card-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application preferences</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Profile Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="display_name">Display Name</Label>
              <Input
                id="display_name"
                value={profile.display_name}
                onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                placeholder="Enter your display name"
              />
            </div>
            <Button onClick={saveProfile} className="w-full">
              <Save className="w-4 h-4 mr-2" />
              Save Profile
            </Button>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="email_campaigns">Campaign notifications</Label>
              <Switch
                id="email_campaigns"
                checked={notifications.email_campaigns}
                onCheckedChange={(checked) => setNotifications({ ...notifications, email_campaigns: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="email_responses">Response notifications</Label>
              <Switch
                id="email_responses"
                checked={notifications.email_responses}
                onCheckedChange={(checked) => setNotifications({ ...notifications, email_responses: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="browser_notifications">Browser notifications</Label>
              <Switch
                id="browser_notifications"
                checked={notifications.browser_notifications}
                onCheckedChange={(checked) => setNotifications({ ...notifications, browser_notifications: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="daily_reports">Daily reports</Label>
              <Switch
                id="daily_reports"
                checked={notifications.daily_reports}
                onCheckedChange={(checked) => setNotifications({ ...notifications, daily_reports: checked })}
              />
            </div>
          </CardContent>
        </Card>

        {/* API Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="w-5 h-5" />
              API Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <Shield className="w-4 h-4" />
                <span className="text-sm font-medium">Security Note</span>
              </div>
              <p className="text-sm text-muted-foreground">
                API keys and sensitive configuration are managed through your Facebook app settings.
                Use the "Add New App" tab when connecting accounts to configure your own Facebook app.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Data Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              Data Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="p-4 bg-destructive/5 border border-destructive rounded-lg">
                <div className="flex items-center gap-2 text-destructive mb-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm font-medium">Danger Zone</span>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  This will permanently delete all your campaigns, messages, and connected accounts.
                  This action cannot be undone.
                </p>
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={clearAllData}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Clear All Data
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SettingsPage;