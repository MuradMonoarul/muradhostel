"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Locale = "en" | "bn";

const en: Record<string, string> = {
  dashboard: "Dashboard",
  students: "Students",
  tasks: "Tasks",
  notices: "Notices",
  attendance: "Attendance",
  sessions: "Class Sessions",
  reports: "Reports",
  audit: "Audit Logs",
  manage: "Hostels & Floors",
  users: "In-charges",
  import: "Import",
  notifications: "Notifications",
  profile: "Profile",
  settings: "Settings",
  logout: "Log out",
  search_ph: "Search by student ID or name",
  welcome: "Welcome",
  total_students: "Total Students",
  total_floors: "Total Floors",
  active_incharges: "Active In-charges",
  pending_reviews: "Pending Reviews",
  present_today: "Present Today",
  absent_today: "Absent Today",
  my_tasks: "My Tasks",
  latest_notices: "Latest Notices",
  attendance_summary: "Attendance Summary",
  recent_updates: "Recent Updates",
  no_tasks: "No tasks assigned yet",
  mark_completed: "Submit for Review",
  deadline: "Deadline",
  approved: "Approved",
  rejected: "Rejected",
  submitted_review: "Submitted for Review",
  assigned: "Assigned",
  cancelled: "Cancelled",
  present: "Present",
  absent: "Absent",
  late: "Late",
  total_classes: "Total Classes",
  attendance_rate: "Attendance Rate",
  quick_search: "Quick student search",
  assign_task: "Assign Task",
  take_attendance: "Take Attendance",
  publish_notice: "Publish Notice",
  create_session: "Create Session",
  add_student: "Add Student",
  import_sheet: "Import Spreadsheet",
  recent_activity: "Recent Activity",
  floor: "Floor",
  room: "Room",
  department: "Department",
  batch: "Batch",
  status: "Status",
  actions: "Actions",
  home: "Home",
  view_all: "View all",
  save: "Save",
  cancel: "Cancel",
  create: "Create",
  update: "Update",
  delete: "Delete",
  edit: "Edit",
  review: "Review",
  submit: "Submit",
  approve: "Approve",
  reject: "Reject",
  pin: "Pin",
  archive: "Archive",
  export_csv: "Export CSV",
  filters: "Filters",
  clear: "Clear",
  loading: "Loading…",
  empty: "Nothing here yet",
  success: "Saved successfully",
  error: "Something went wrong",
  sign_in: "Sign in",
  sign_in_sub: "Access your HostelHub dashboard",
  identifier: "Email or Student ID",
  password: "Password",
  forgot: "Forgot password?",
  demo_hint: "Use demo accounts below to explore each role",
};

const bn: Record<string, string> = {
  dashboard: "ড্যাশবোর্ড",
  students: "শিক্ষার্থী",
  tasks: "কাজ",
  notices: "নোটিশ",
  attendance: "উপস্থিতি",
  sessions: "ক্লাস সেশন",
  reports: "রিপোর্ট",
  audit: "অডিট লগ",
  manage: "হোস্টেল ও ফ্লোর",
  users: "ফ্লোর ইনচার্জ",
  import: "ইমপোর্ট",
  notifications: "বিজ্ঞপ্তি",
  profile: "প্রোফাইল",
  settings: "সেটিংস",
  logout: "লগ আউট",
  search_ph: "স্টুডেন্ট আইডি বা নাম দিয়ে খুঁজুন",
  welcome: "স্বাগতম",
  total_students: "মোট শিক্ষার্থী",
  total_floors: "মোট ফ্লোর",
  active_incharges: "সক্রিয় ইনচার্জ",
  pending_reviews: "যাচাইয়ের অপেক্ষায়",
  present_today: "আজ উপস্থিত",
  absent_today: "আজ অনুপস্থিত",
  my_tasks: "আমার কাজ",
  latest_notices: "সাম্প্রতিক নোটিশ",
  attendance_summary: "উপস্থিতির তথ্য",
  recent_updates: "সাম্প্রতিক আপডেট",
  no_tasks: "এখনো কোনো কাজ দেওয়া হয়নি",
  mark_completed: "কাজ শেষ হিসেবে জমা দিন",
  deadline: "শেষ সময়",
  approved: "অনুমোদিত",
  rejected: "বাতিল",
  submitted_review: "যাচাইয়ের অপেক্ষায়",
  assigned: "অর্পিত",
  cancelled: "বাতিলকৃত",
  present: "উপস্থিত",
  absent: "অনুপস্থিত",
  late: "দেরি করে উপস্থিত",
  total_classes: "মোট ক্লাস",
  attendance_rate: "উপস্থিতির হার",
  quick_search: "শিক্ষার্থী খুঁজুন",
  assign_task: "কাজ দিন",
  take_attendance: "উপস্থিতি নিন",
  publish_notice: "নোটিশ প্রকাশ করুন",
  create_session: "সেশন তৈরি করুন",
  add_student: "শিক্ষার্থী যোগ করুন",
  import_sheet: "স্প্রেডশিট ইমপোর্ট",
  recent_activity: "সাম্প্রতিক কার্যক্রম",
  floor: "ফ্লোর",
  room: "রুম",
  department: "বিভাগ",
  batch: "ব্যাচ",
  status: "অবস্থা",
  actions: "অ্যাকশন",
  home: "হোম",
  view_all: "সব দেখুন",
  save: "সংরক্ষণ",
  cancel: "বাতিল",
  create: "তৈরি করুন",
  update: "আপডেট",
  delete: "মুছুন",
  edit: "সম্পাদনা",
  review: "যাচাই",
  submit: "জমা দিন",
  approve: "অনুমোদন",
  reject: "বাতিল",
  pin: "পিন",
  archive: "আর্কাইভ",
  export_csv: "CSV ডাউনলোড",
  filters: "ফিল্টার",
  clear: "মুছুন",
  loading: "লোড হচ্ছে…",
  empty: "এখানে এখনো কিছু নেই",
  success: "সফলভাবে সংরক্ষিত",
  error: "কিছু ভুল হয়েছে",
  sign_in: "সাইন ইন",
  sign_in_sub: "আপনার HostelHub ড্যাশবোর্ডে প্রবেশ করুন",
  identifier: "ইমেইল বা স্টুডেন্ট আইডি",
  password: "পাসওয়ার্ড",
  forgot: "পাসওয়ার্ড ভুলে গেছেন?",
  demo_hint: "প্রতিটি ভূমিকা দেখতে নিচের ডেমো অ্যাকাউন্ট ব্যবহার করুন",
};

const dicts: Record<Locale, Record<string, string>> = { en, bn };

type Ctx = { locale: Locale; setLocale: (l: Locale) => void; t: (k: string) => string };
const I18nCtx = createContext<Ctx>({ locale: "en", setLocale: () => {}, t: (k) => k });

export function LanguageProvider({
  children,
  defaultLocale,
}: {
  children: React.ReactNode;
  defaultLocale: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("hh-locale") : null;
    if (saved === "en" || saved === "bn") setLocaleState(saved);
  }, []);
  const setLocale = (l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem("hh-locale", l);
      document.documentElement.lang = l === "bn" ? "bn" : "en";
    } catch {}
  };
  const t = (k: string) => dicts[locale][k] ?? dicts.en[k] ?? k;
  return <I18nCtx.Provider value={{ locale, setLocale, t }}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  return useContext(I18nCtx);
}
