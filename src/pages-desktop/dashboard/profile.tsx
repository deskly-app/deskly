import { useAuth } from "@/hooks/useAuth";
import { getStudentProfile, ProfileData } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DirectoryHeading, DirectoryLoading, Field, Portrait } from "@/components/StudentDirectory";
import { House, IdCard, Users } from "lucide-react";

export default function StudentProfilePage() {
  const { loading: authLoading } = useAuth();
  const {
    data: profile,
    loading,
    error,
    retry: fetchProfile,
  } = useOfflineData<ProfileData>({
    cacheKey: "deskly::cache::profile",
    fetcher: getStudentProfile,
  });

  if (authLoading || (loading && !profile)) return <DirectoryLoading label="Loading profile" />;
  if (!profile?.student) return <ErrorDisplay message={error ?? "No profile available."} onRetry={fetchProfile} />;

  const { student, proctor, hostel } = profile;
  return (
    <div className="desk-page records">
      <DirectoryHeading title="My Profile" />
      <Card className="rounded-3xl py-0 shadow-xs ring-0">
        <CardContent className="grid items-center gap-6 bg-linear-to-r from-(--tone-2) to-card p-5 sm:p-7 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex min-w-0 flex-wrap items-center gap-5">
            <Portrait photo={student.photoUrl} name={student.name} className="size-24 bg-card text-3xl ring-4 ring-card sm:size-32" />
            <div className="min-w-0 flex-1 basis-40 space-y-2 wrap-anywhere">
              <Badge variant="outline" className="rounded-full border-0 bg-card px-3 text-(--record-ink)">Student</Badge>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{student.name}</h2>
              <p className="text-sm font-medium text-(--record-sub)">{student.program}</p>
            </div>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label="Registration number" value={student.registerNumber} copy />
            <Field label="Application number" value={student.applicationNumber} copy />
          </dl>
        </CardContent>
      </Card>

      <div className={proctor ? "grid gap-(--gap) lg:grid-cols-2" : ""}>
        <Card className="gap-6 rounded-3xl p-5 ring-0 sm:p-7">
          <CardHeader className="px-0">
            <CardTitle className="flex items-center gap-3 text-lg font-bold"><IdCard className="size-5 text-(--record-ink)" />Personal details</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <dl className="grid grid-cols-2 gap-5">
              <Field label="Date of birth" value={student.dob} />
              <Field label="Gender" value={student.gender} />
              <Field className="col-span-2" label="Mobile number" value={student.mobile} copy />
              <Field className="col-span-2" label="VIT email" value={student.vitEmail} copy />
              <Field className="col-span-2" label="Personal email" value={student.personalEmail} copy />
            </dl>
          </CardContent>
        </Card>

        {proctor && (
          <Card className="gap-5 rounded-3xl p-5 ring-0 sm:p-7">
            <CardHeader className="px-0">
              <CardTitle className="flex items-center gap-3 text-lg font-bold"><Users className="size-5 text-(--record-ink)" />My proctor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 px-0">
              <div className="flex items-center gap-4">
                <Portrait photo={proctor.photoUrl} name={proctor.name} className="size-16 bg-(--tone-1)" />
                <div className="min-w-0 wrap-anywhere">
                  <h2 className="text-base font-bold">{proctor.name || "—"}</h2>
                  <p className="mt-1 text-sm text-(--record-sub)">{proctor.designation}</p>
                </div>
              </div>
              <dl className="grid gap-5 sm:grid-cols-2">
                <Field label="Faculty ID" value={proctor.facultyId} />
                <Field label="School" value={proctor.school} />
                <Field label="Cabin" value={proctor.cabin} />
                <Field label="Mobile" value={proctor.mobile} copy />
                <Field className="sm:col-span-2" label="Proctor email" value={proctor.email} copy />
              </dl>
            </CardContent>
          </Card>
        )}
      </div>
      {hostel && (
        <Card className="rounded-3xl p-5 ring-0 sm:p-7">
          <CardHeader className="px-0">
            <CardTitle className="flex items-center gap-3 text-lg font-bold"><House className="size-5 text-(--record-ink)" />Hostel details</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              <Field label="Block" value={hostel.blockName} /><Field label="Room" value={hostel.roomNumber} />
              <Field label="Bed type" value={hostel.bedType} /><Field label="Mess choice" value={hostel.messType} />
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
