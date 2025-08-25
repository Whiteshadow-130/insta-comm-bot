import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  ArrowUpRight
} from "lucide-react";

const DashboardOverview = () => {
  const stats = [
    {
      title: "Messages Sent",
      value: "2,847",
      change: "+12.5%",
      trend: "up",
      icon: MessageSquare,
      color: "text-primary"
    },
    {
      title: "Active Campaigns",
      value: "8",
      change: "+2",
      trend: "up",
      icon: Activity,
      color: "text-success"
    },
    {
      title: "Response Rate",
      value: "23.4%",
      change: "+3.2%",
      trend: "up",
      icon: TrendingUp,
      color: "text-accent"
    },
    {
      title: "New Leads",
      value: "156",
      change: "+18.7%",
      trend: "up",
      icon: Users,
      color: "text-warning"
    }
  ];

  const campaigns = [
    {
      id: 1,
      name: "Summer Sale Promotion",
      platform: "instagram",
      status: "active",
      messages: 456,
      responseRate: "28.3%",
      postId: "12345678901234567"
    },
    {
      id: 2,
      name: "Product Launch Announcement",
      platform: "facebook",
      status: "active",
      messages: 234,
      responseRate: "31.2%",
      postId: "98765432109876543"
    },
    {
      id: 3,
      name: "Weekly Contest",
      platform: "instagram",
      status: "paused",
      messages: 123,
      responseRate: "19.5%",
      postId: "11223344556677889"
    }
  ];

  const recentActivity = [
    {
      id: 1,
      type: "message_sent",
      content: "DM sent to @johndoe for Summer Sale campaign",
      time: "2 minutes ago",
      status: "success"
    },
    {
      id: 2,
      type: "campaign_created",
      content: "New campaign 'Flash Sale' created",
      time: "15 minutes ago",
      status: "info"
    },
    {
      id: 3,
      type: "response_received",
      content: "User @jane_smith responded to Product Launch DM",
      time: "23 minutes ago",
      status: "success"
    },
    {
      id: 4,
      type: "error",
      content: "Failed to send DM - Rate limit reached",
      time: "1 hour ago",
      status: "error"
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

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <Card key={index} className="p-6 bg-gradient-card hover:shadow-elegant transition-all duration-300">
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
            {campaigns.map((campaign) => (
              <div key={campaign.id} className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors">
                <div className="flex items-center gap-3">
                  {campaign.platform === "instagram" ? (
                    <Instagram className="w-5 h-5 text-primary" />
                  ) : (
                    <Facebook className="w-5 h-5 text-primary" />
                  )}
                  <div>
                    <h3 className="font-medium text-card-foreground">{campaign.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {campaign.messages} messages • {campaign.responseRate} response rate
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
            ))}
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
            {recentActivity.map((activity) => (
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
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default DashboardOverview;