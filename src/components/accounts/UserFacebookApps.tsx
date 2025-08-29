import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Facebook, Trash2, Link, Eye, EyeOff } from "lucide-react";

interface UserFacebookApp {
  id: string;
  app_id: string;
  app_name: string | null;
  is_active: boolean;
  created_at: string;
}

interface UserFacebookAppsProps {
  onConnectWithApp: (appId: string) => void;
}

const UserFacebookApps = ({ onConnectWithApp }: UserFacebookAppsProps) => {
  const [apps, setApps] = useState<UserFacebookApp[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchUserApps();
  }, []);

  const fetchUserApps = async () => {
    try {
      const { data, error } = await supabase
        .from('user_facebook_apps')
        .select('id, app_id, app_name, is_active, created_at')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setApps(data || []);
    } catch (error) {
      console.error('Error fetching user Facebook apps:', error);
      toast({
        title: "Error",
        description: "Failed to load your Facebook apps",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const deleteApp = async (appId: string) => {
    try {
      const { error } = await supabase
        .from('user_facebook_apps')
        .update({ is_active: false })
        .eq('id', appId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Facebook app removed successfully",
      });

      fetchUserApps();
    } catch (error) {
      console.error('Error deleting Facebook app:', error);
      toast({
        title: "Error",
        description: "Failed to remove Facebook app",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="text-center py-4">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
        <p className="mt-2 text-sm text-muted-foreground">Loading your Facebook apps...</p>
      </div>
    );
  }

  if (apps.length === 0) {
    return (
      <div className="text-center py-8">
        <Facebook className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
        <p className="text-muted-foreground">No Facebook apps configured yet</p>
        <p className="text-sm text-muted-foreground">Add your first app to start connecting accounts</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Your Facebook Apps</h3>
      {apps.map((app) => (
        <Card key={app.id} className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gradient-primary">
                <Facebook className="w-4 h-4 text-primary-foreground" />
              </div>
              <div>
                <h4 className="font-medium">
                  {app.app_name || `App ${app.app_id.substring(0, 8)}...`}
                </h4>
                <p className="text-sm text-muted-foreground">
                  App ID: {app.app_id}
                </p>
                <p className="text-xs text-muted-foreground">
                  Added: {new Date(app.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={app.is_active ? "default" : "secondary"}>
                {app.is_active ? "Active" : "Inactive"}
              </Badge>
              <Button
                size="sm"
                onClick={() => onConnectWithApp(app.app_id)}
              >
                <Link className="w-4 h-4 mr-1" />
                Connect
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => deleteApp(app.id)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
};

export default UserFacebookApps;