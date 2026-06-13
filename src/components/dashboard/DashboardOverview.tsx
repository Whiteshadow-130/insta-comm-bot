import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRealTimeStats, useRealTimeCampaigns, useRealTimeActivity } from "@/hooks/useRealTimeData";
import { 
  MessageSquare, 
  TrendingUp, 
  Users,
  Activity,
  Instagram,
  Facebook,
  Play,
  Pause,
  MoreHorizontal,
  ArrowUpRight,
  Info
} from "lucide-react";

const DashboardOverview = () => {
  const { stats: realStats, loading: statsLoading } = useRealTimeStats();
  const { campaigns, loading: campaignsLoading } = useRealTimeCampaigns();
  const { activities: recentActivity, loading: activitiesLoading } = useRealTimeActivity();

  const stats = [
    {
      title: "Messages Sent",
      value: realStats.messagesSent.toString(),
      change: "+12.5%",
      trend: "up",
      icon: MessageSquare,
      color: "text-primary"
    },
    {
      title: "Active Campaigns",
      value: realStats.activeCampaigns.toString(),
      change: "+2",
      trend: "up",
      icon: Activity,
      color: "text-success"
    },
    {
      title: "Response Rate",
      value: `${realStats.responseRate}%`,
      change: "+3.2%",
      trend: "up",
      icon: TrendingUp,
      color: "text-accent"
    },
    {
      title: "New Leads",
      value: realStats.newLeads.toString(),
      change: "+18.7%",
      trend: "up",
      icon: Users,
      color: "text-warning"
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Welcome Section */}
      <div className="bg-gradient-hero rounded-xl p-6 text-primary-foreground">
        <h1 className="text-2xl font-bold mb-2">Welcome back! 👋</h1>
        <p className="text-primary-foreground/80 mb-4">
          Your automation campaigns are performing great. Here's what's happening today.
        </p>
        <Button variant="secondary" size="lg">
          Create New Campaign
        </Button>
      </div>

      {/* Token Source Note */}
      <div className="flex items-start gap-3 p-4 rounded-lg border border-border bg-card">
        <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm text-muted-foreground space-y-1">
          <p>
            <span className="font-medium text-card-foreground">connected_accounts access_token</span> get from{" "}
            <a
              href="https://business.facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              https://business.facebook.com
            </a>{" "}
            System users
          </p>
          <p>
            <span className="font-medium text-card-foreground">page_app_token</span> get from{" "}
            <a
              href="https://developers.facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              https://developers.facebook.com
            </a>{" "}
            API setup with Instagram business login
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <Card key={index} className="p-6 hover:shadow-elegant transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                <p className="text-2xl font-bold text-card-foreground">{stat.value}</p>
                <div className="flex items-center gap-1 mt-1">
                  <ArrowUpRight className="w-3 h-3 text-success" />
                  <span className="text-xs text-success">{stat.change}</span>
                </div>
              </div>
              <div className={`p-3 rounded-lg bg-secondary ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Active Campaigns */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-card-foreground">Active Campaigns</h2>
            <Button variant="outline" size="sm">
              View All
            </Button>
          </div>
          <div className="space-y-4">
            {campaignsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-sm text-muted-foreground">Loading campaigns...</p>
              </div>
            ) : campaigns.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No active campaigns found</p>
              </div>
            ) : (
              campaigns.map((campaign) => (
                <div key={campaign.id} className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors">
                  <div className="flex items-center gap-3">
                    {campaign.connected_accounts?.platform === "instagram" ? (
                      <Instagram className="w-5 h-5 text-primary" />
                    ) : (
                      <Facebook className="w-5 h-5 text-primary" />
                    )}
                    <div>
                      <h3 className="font-medium text-card-foreground">{campaign.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {campaign.messages} messages • {campaign.responseRate}% response rate
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={campaign.status === "active" ? "default" : "secondary"}>
                      {campaign.status}
                    </Badge>
                    <Button variant="ghost" size="icon">
                      {campaign.status === "active" ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </Button>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Activity */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-card-foreground">Recent Activity</h2>
            <Button variant="outline" size="sm">
              View All
            </Button>
          </div>
          <div className="space-y-4">
            {activitiesLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-sm text-muted-foreground">Loading activity...</p>
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No recent activity</p>
              </div>
            ) : (
              recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-2 ${
                    activity.status === "success" ? "bg-success" :
                    activity.status === "error" ? "bg-destructive" :
                    "bg-primary"
                  }`}></div>
                  <div className="flex-1">
                    <p className="text-sm text-card-foreground">{activity.content}</p>
                    <p className="text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default DashboardOverview;