import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { 
  Home, 
  MessageSquare, 
  BarChart3, 
  Settings, 
  Plus,
  Instagram,
  Facebook,
  Users,
  Zap,
  LogOut,
  BookOpen,
  FileText
} from "lucide-react";

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: Home, path: "/dashboard" },
    { id: "campaigns", label: "Campaigns", icon: MessageSquare, badge: "3", path: "/campaigns" },
    { id: "posts", label: "Posts & Comments", icon: Instagram, path: "/posts" },
    { id: "analytics", label: "Analytics", icon: BarChart3, path: "/analytics" },
    { id: "accounts", label: "Accounts", icon: Users, path: "/accounts" },
    { id: "api-docs", label: "API Docs", icon: BookOpen, path: "/api-docs" },
    { id: "api-logs", label: "API Logs", icon: FileText, path: "/api-logs" },
    { id: "settings", label: "Settings", icon: Settings, path: "/settings" },
  ];

  const getActiveTab = () => {
    const currentPath = location.pathname;
    if (currentPath === "/" || currentPath === "/dashboard") return "dashboard";
    return currentPath.slice(1); // Remove leading slash
  };

  const [connectedAccounts, setConnectedAccounts] = useState([]);

  useEffect(() => {
    fetchConnectedAccounts();
  }, []);

  const fetchConnectedAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from('connected_accounts')
        .select('platform, account_name, is_active')
        .eq('is_active', true)
        .limit(5);

      if (error) throw error;

      setConnectedAccounts(data || []);
    } catch (error) {
      console.error('Error fetching connected accounts:', error);
    }
  };

  return (
    <div className={`${isCollapsed ? 'w-16' : 'w-64'} transition-all duration-300 h-screen bg-card border-r border-border flex flex-col`}>
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-primary rounded-lg flex items-center justify-center">
            <Zap className="w-4 h-4 text-primary-foreground" />
          </div>
          {!isCollapsed && (
            <div>
              <h2 className="font-semibold text-card-foreground">AutoDM Pro</h2>
              <p className="text-xs text-muted-foreground">Social Automation</p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 p-2">
        <div className="space-y-1">
          {menuItems.map((item) => (
            <Button
              key={item.id}
              variant={getActiveTab() === item.id ? "secondary" : "ghost"}
              className={`w-full justify-start ${isCollapsed ? 'px-2' : 'px-3'}`}
              onClick={() => navigate(item.path)}
            >
              <item.icon className="w-4 h-4" />
              {!isCollapsed && (
                <>
                  <span className="ml-2">{item.label}</span>
                  {item.badge && (
                    <Badge variant="secondary" className="ml-auto">
                      {item.badge}
                    </Badge>
                  )}
                </>
              )}
            </Button>
          ))}
        </div>

        {/* Connected Accounts */}
        {!isCollapsed && (
          <div className="mt-6">
            <h3 className="text-xs font-medium text-muted-foreground mb-2 px-3">
              CONNECTED ACCOUNTS
            </h3>
            <div className="space-y-2">
              {connectedAccounts.map((account, index) => (
                <Card key={index} className="p-3">
                  <div className="flex items-center gap-2">
                    {account.platform === "instagram" ? (
                      <Instagram className="w-4 h-4 text-primary" />
                    ) : (
                      <Facebook className="w-4 h-4 text-primary" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-card-foreground truncate">
                        {account.account_name}
                      </p>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 bg-success rounded-full"></div>
                        <span className="text-xs text-muted-foreground">Active</span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
              
              {connectedAccounts.length === 0 && (
                <div className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">No accounts connected</p>
                </div>
              )}
              
              <Button variant="outline" size="sm" className="w-full">
                <Plus className="w-3 h-3 mr-1" />
                Add Account
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Logout Button */}
      <div className="p-2 border-t border-border">
        {!isCollapsed && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full mb-2 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={async () => {
              await supabase.auth.signOut();
            }}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => setIsCollapsed(!isCollapsed)}
        >
          {isCollapsed ? "→" : "←"}
        </Button>
      </div>
    </div>
  );
};

export default Sidebar;