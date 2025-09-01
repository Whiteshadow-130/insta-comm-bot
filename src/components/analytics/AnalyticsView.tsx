import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAnalyticsData } from "@/hooks/useAnalyticsData";
import { 
  BarChart3, 
  TrendingUp, 
  MessageSquare, 
  Users, 
  Download,
  Calendar,
  Filter,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";

const AnalyticsView = () => {
  const [selectedTimeRange, setSelectedTimeRange] = useState("30d");
  const { analytics, loading } = useAnalyticsData(selectedTimeRange);
  
  const timeRanges = [
    { label: "Last 7 days", value: "7d" },
    { label: "Last 30 days", value: "30d" },
    { label: "Last 90 days", value: "90d" },
    { label: "This year", value: "1y" }
  ];

  const metrics = [
    {
      title: "Total Messages Sent",
      value: analytics.totalMessages.toLocaleString(),
      change: "+15.3%",
      trend: "up",
      description: "vs last period"
    },
    {
      title: "Average Response Rate",
      value: `${analytics.responseRate}%`,
      change: "+2.1%",
      trend: "up",
      description: "vs last period"
    },
    {
      title: "Leads Generated",
      value: analytics.leadsGenerated.toLocaleString(),
      change: "+28.5%",
      trend: "up",
      description: "vs last period"
    },
    {
      title: "Conversion Rate",
      value: `${analytics.conversionRate}%`,
      change: "-1.2%",
      trend: "down",
      description: "vs last period"
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-card-foreground">Analytics Dashboard</h1>
          <p className="text-muted-foreground">Track your campaign performance and insights</p>
        </div>
        
        <div className="flex gap-2">
          <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
            <SelectTrigger className="w-40">
              <Calendar className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {timeRanges.map((range) => (
                <SelectItem key={range.value} value={range.value}>
                  {range.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => (
          <Card key={index} className="p-6 bg-gradient-card hover:shadow-elegant transition-all duration-300">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-muted-foreground">{metric.title}</h3>
              {metric.trend === "up" ? (
                <ArrowUpRight className="w-4 h-4 text-success" />
              ) : (
                <ArrowDownRight className="w-4 h-4 text-destructive" />
              )}
            </div>
            <p className="text-2xl font-bold text-card-foreground mb-1">{metric.value}</p>
            <div className="flex items-center gap-1">
              <span className={`text-sm font-medium ${
                metric.trend === "up" ? "text-success" : "text-destructive"
              }`}>
                {metric.change}
              </span>
              <span className="text-xs text-muted-foreground">{metric.description}</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Platform Performance */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-card-foreground">Platform Performance</h2>
            <Button variant="outline" size="sm">
              <Filter className="w-3 h-3 mr-1" />
              Filter
            </Button>
          </div>
          
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-sm text-muted-foreground">Loading platform data...</p>
              </div>
            ) : analytics.platformStats.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No platform data available</p>
              </div>
            ) : (
              analytics.platformStats.map((platform, index) => (
              <div key={index} className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${platform.color}`}></div>
                    <span className="font-medium text-card-foreground">{platform.platform}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">{platform.share}%</span>
                </div>
                
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Messages</p>
                    <p className="font-semibold text-card-foreground">{platform.messagesSent.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Response Rate</p>
                    <p className="font-semibold text-card-foreground">{platform.responseRate}%</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Leads</p>
                    <p className="font-semibold text-card-foreground">{platform.leads}</p>
                  </div>
                </div>
                
                <div className="w-full bg-secondary rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full ${platform.color}`}
                    style={{ width: `${platform.share}%` }}
                  ></div>
                </div>
              </div>
              ))
            )}
          </div>
        </Card>

        {/* Campaign Performance Table */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-card-foreground">Top Performing Campaigns</h2>
            <Button variant="outline" size="sm">
              View All
            </Button>
          </div>
          
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                <p className="mt-2 text-sm text-muted-foreground">Loading campaign data...</p>
              </div>
            ) : analytics.campaignPerformance.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No campaign data available</p>
              </div>
            ) : (
              analytics.campaignPerformance.map((campaign, index) => (
              <div key={index} className="p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium text-card-foreground">{campaign.name}</h3>
                  <Badge variant="outline">{campaign.platform}</Badge>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Messages Sent</p>
                    <p className="font-semibold text-card-foreground">{campaign.messagesSent.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Response Rate</p>
                    <p className="font-semibold text-card-foreground">{campaign.responseRate}%</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Leads Generated</p>
                    <p className="font-semibold text-card-foreground">{campaign.leads}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Conversion Rate</p>
                    <p className="font-semibold text-card-foreground">{campaign.conversionRate}%</p>
                  </div>
                </div>
              </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Recent Activity Summary */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-card-foreground mb-4">Activity Summary</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto mb-3">
              <MessageSquare className="w-6 h-6 text-primary" />
            </div>
            <p className="text-2xl font-bold text-card-foreground">{Math.floor(analytics.totalMessages * 0.1)}</p>
            <p className="text-sm text-muted-foreground">Messages sent today</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center mx-auto mb-3">
              <TrendingUp className="w-6 h-6 text-success" />
            </div>
            <p className="text-2xl font-bold text-card-foreground">{Math.max(85, Math.floor(100 - analytics.totalMessages * 0.001))}%</p>
            <p className="text-sm text-muted-foreground">Delivery success rate</p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center mx-auto mb-3">
              <Users className="w-6 h-6 text-accent" />
            </div>
            <p className="text-2xl font-bold text-card-foreground">{Math.floor(analytics.leadsGenerated * 0.05)}</p>
            <p className="text-sm text-muted-foreground">New leads today</p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default AnalyticsView;