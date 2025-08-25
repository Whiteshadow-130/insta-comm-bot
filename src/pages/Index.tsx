import { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import CampaignManager from "@/components/campaigns/CampaignManager";
import AnalyticsView from "@/components/analytics/AnalyticsView";

const Index = () => {
  const [activeTab, setActiveTab] = useState("dashboard");

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardOverview />;
      case "campaigns":
        return <CampaignManager />;
      case "analytics":
        return <AnalyticsView />;
      case "accounts":
        return <div className="p-6 text-center text-muted-foreground">Accounts management coming soon...</div>;
      case "settings":
        return <div className="p-6 text-center text-muted-foreground">Settings panel coming soon...</div>;
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="flex-1 overflow-auto">
        <div className="p-6">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default Index;
