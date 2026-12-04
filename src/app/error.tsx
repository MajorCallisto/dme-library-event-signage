"use client";
import { CalendarScreen } from "@/components/CalendarScreen";

/**
 * Shown if a page fails while drawing. It says nothing about the failure: the sign shows a QR code for the
 * Library's events calendar and the phone page a link to it, and the page reloads itself once the server
 * answers (see CalendarScreen).
 */
const ErrorPage = () => <CalendarScreen />;

export default ErrorPage;
