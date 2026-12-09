import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Password@123";

async function main() {
  console.log("Seeding MITS Gwalior Training & Placement Portal database...");

  // Clear existing data in dependency order for idempotent seeding
  await prisma.application.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.drive.deleteMany();
  await prisma.studentProfile.deleteMany();
  await prisma.recruiterProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. MITS Gwalior TPO Admin Account (official T&P Cell email: tnp@mitsgwalior.in)
  await prisma.user.create({
    data: {
      email: "tnp@mitsgwalior.in",
      passwordHash,
      fullName: "Ms. Hemlata Arya",
      role: "TPO",
    },
  });

  // 2. Real MITS Gwalior Recruiter Accounts (2 Approved, 1 Pending TPO Approval)
  const tejasRecruiter = await prisma.user.create({
    data: {
      email: "hr@tejasnetworks.example.com",
      passwordHash,
      fullName: "Rohan Deshpande",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          companyName: "Tejas Networks",
          designation: "Senior Talent Acquisition Specialist",
          companyWebsite: "https://www.tejasnetworks.com",
          phone: "+91 80 4179 4600",
          approvalStatus: "APPROVED",
        },
      },
    },
    include: { recruiterProfile: true },
  });

  const accentureRecruiter = await prisma.user.create({
    data: {
      email: "campus@accenture.example.com",
      passwordHash,
      fullName: "Priya Kapoor",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          companyName: "Accenture India",
          designation: "Campus Recruitment Lead",
          companyWebsite: "https://www.accenture.com/in-en",
          phone: "+91 98765 43210",
          approvalStatus: "APPROVED",
        },
      },
    },
    include: { recruiterProfile: true },
  });

  await prisma.user.create({
    data: {
      email: "talent@cgpower.example.com",
      passwordHash,
      fullName: "Vikram Kulkarni",
      role: "RECRUITER",
      recruiterProfile: {
        create: {
          companyName: "CG Power & Industrial Solutions",
          designation: "HR Manager - Campus Hiring",
          companyWebsite: "https://www.cgglobal.com",
          phone: "+91 91234 56789",
          approvalStatus: "PENDING",
        },
      },
    },
  });

  // 3. MITS Gwalior Student Accounts (0901<BRANCH><YY>1<SEQ> enrollment format & @mitsgwl.ac.in emails)
  const studentEligible = await prisma.user.create({
    data: {
      email: "23it1001@mitsgwl.ac.in",
      passwordHash,
      fullName: "Aarav Sharma",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901IT231001",
          branch: "IT",
          graduationYear: 2027,
          cgpa: 8.5,
          activeBacklogs: 0,
          skills: "React, TypeScript, Node.js, SQL",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  await prisma.user.create({
    data: {
      email: "23it1042@mitsgwl.ac.in",
      passwordHash,
      fullName: "Rohan Kulkarni",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901IT231042",
          branch: "IT",
          graduationYear: 2027,
          cgpa: 6.0,
          activeBacklogs: 1,
          skills: "Python, HTML, CSS",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
  });

  await prisma.user.create({
    data: {
      email: "23cs1019@mitsgwl.ac.in",
      passwordHash,
      fullName: "Priya Nair",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901CS231019",
          branch: "CSE",
          graduationYear: 2027,
          cgpa: 8.9,
          activeBacklogs: 0,
          skills: "Java, Spring Boot, PostgreSQL",
          resumeUrl: null,
          verificationStatus: "PENDING",
        },
      },
    },
  });

  const ananyaCse = await prisma.user.create({
    data: {
      email: "23cs1007@mitsgwl.ac.in",
      passwordHash,
      fullName: "Ananya Iyer",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901CS231007",
          branch: "CSE",
          graduationYear: 2027,
          cgpa: 9.1,
          activeBacklogs: 0,
          skills: "C++, Go, Kubernetes, React, System Design",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  const kabirAids = await prisma.user.create({
    data: {
      email: "23ad1012@mitsgwl.ac.in",
      passwordHash,
      fullName: "Kabir Mehta",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901AD231012",
          branch: "AI_DS",
          graduationYear: 2027,
          cgpa: 8.2,
          activeBacklogs: 0,
          skills: "Python, PyTorch, SQL, FastAPI, Docker",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  await prisma.user.create({
    data: {
      email: "23ec1028@mitsgwl.ac.in",
      passwordHash,
      fullName: "Sneha Deshmukh",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901EC231028",
          branch: "ECE",
          graduationYear: 2027,
          cgpa: 7.8,
          activeBacklogs: 0,
          skills: "Embedded C, Verilog, VLSI, Python",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "PENDING",
        },
      },
    },
  });

  const adityaEe = await prisma.user.create({
    data: {
      email: "23ee1014@mitsgwl.ac.in",
      passwordHash,
      fullName: "Aditya Tomar",
      role: "STUDENT",
      studentProfile: {
        create: {
          rollNumber: "0901EE231014",
          branch: "EE",
          graduationYear: 2027,
          cgpa: 8.1,
          activeBacklogs: 0,
          skills: "MATLAB Simulink, Power Systems, PLC, C",
          resumeUrl: "/uploads/resumes/sample-resume.pdf",
          verificationStatus: "VERIFIED",
        },
      },
    },
    include: { studentProfile: true },
  });

  // 4. Sample MITS Gwalior Placement & Internship Drives (4 OPEN, 1 PENDING_APPROVAL)
  const now = Date.now();
  const daysFromNow = (days: number) => new Date(now + days * 24 * 60 * 60 * 1000);

  const tejasDrive = await prisma.drive.create({
    data: {
      postedByRecruiterId: tejasRecruiter.recruiterProfile!.id,
      companyName: "Tejas Networks",
      roleTitle: "Software & Embedded R&D Engineer",
      description:
        "Design and develop optical networking, 5G telecom software, and embedded Linux systems. Open to B.Tech final-year students under MITS-DU Core Domain norms.",
      driveType: "FULL_TIME",
      compensation: "10 LPA",
      location: "Bengaluru",
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(30),
      status: "OPEN",
    },
  });

  const cloudologixDrive = await prisma.drive.create({
    data: {
      postedByRecruiterId: null,
      companyName: "Cloudologix",
      roleTitle: "Cloud & Backend Engineering Intern (VIII Sem)",
      description:
        "Full-semester VIII Sem industry internship (DLC-9 eligible) building cloud-native microservices and telemetry pipelines, with PPO conversion opportunity up to 12 LPA.",
      driveType: "INTERNSHIP",
      compensation: "30,000 / month",
      location: "Hyderabad (Hybrid)",
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(20),
      status: "OPEN",
    },
  });

  const airbusDrive = await prisma.drive.create({
    data: {
      postedByRecruiterId: null,
      companyName: "Airbus India Pvt. Ltd.",
      roleTitle: "Associate Systems & Flight Software Engineer",
      description:
        "Avionics systems engineering, embedded verification, and aerospace data tooling at Airbus India Engineering Centre.",
      driveType: "FULL_TIME",
      compensation: "12 LPA",
      location: "Bengaluru",
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,EE,ME,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(35),
      status: "OPEN",
    },
  });

  await prisma.drive.create({
    data: {
      postedByRecruiterId: accentureRecruiter.recruiterProfile!.id,
      companyName: "Accenture India",
      roleTitle: "Associate Software Engineer (ASE)",
      description:
        "Campus recruitment drive for full-stack application development, cloud engineering, and enterprise technology delivery across India.",
      driveType: "FULL_TIME",
      compensation: "4.5 LPA",
      location: "Gurugram / Pune / Bengaluru",
      minCgpa: 6.5,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,EE,ME,CE,AI_DS",
      graduationYear: 2027,
      deadline: daysFromNow(25),
      status: "OPEN",
    },
  });

  await prisma.drive.create({
    data: {
      postedByRecruiterId: tejasRecruiter.recruiterProfile!.id,
      companyName: "Tejas Networks",
      roleTitle: "5G & Firmware Engineering Intern",
      description:
        "6-month VIII semester internship on 5G RAN protocols, C/C++ packet processing, and hardware-software validation.",
      driveType: "INTERNSHIP",
      compensation: "35,000 / month",
      location: "Bengaluru",
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: "CSE,IT,ECE,EE",
      graduationYear: 2027,
      deadline: daysFromNow(28),
      status: "PENDING_APPROVAL",
    },
  });

  // Seed realistic initial applications for TPO & Recruiter views
  if (ananyaCse.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: tejasDrive.id,
        studentId: ananyaCse.studentProfile.id,
        status: "SELECTED",
      },
    });
  }

  if (kabirAids.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: cloudologixDrive.id,
        studentId: kabirAids.studentProfile.id,
        status: "SHORTLISTED",
      },
    });
  }

  if (adityaEe.studentProfile) {
    await prisma.application.create({
      data: {
        driveId: airbusDrive.id,
        studentId: adityaEe.studentProfile.id,
        status: "INTERVIEW",
      },
    });
  }

  // 5. MITS Gwalior T&P Announcements
  await prisma.announcement.createMany({
    data: [
      {
        title: "MITS-DU Placement Season Kickoff & Profile Verification",
        message:
          "All full-time final-year students must verify their enrollment details (0901...), CGPA, active backlogs, and upload a resume in the official MITS College format. Profiles are verified by the T&P Cell (tnp@mitsgwalior.in). Remember: formal dress and Institute ID card are mandatory for all campus processes.",
      },
      {
        title: "MITS-DU Placement Policy Reminder: One Student One Job & 2x CTC Rule",
        message:
          "As per MITS-DU Placement Policy (Rules 8–12 & 17), One Student One Job applies (students placed in a Mass Recruiter / Day-1 IT company may appear for a Core domain company, revoking the earlier offer upon selection; core-placed students require >= 2x CTC to upgrade). Skipping 2 consecutive drives or a >= 3.0 LPA eligible drive, or withdrawing mid-process, leads to debarment.",
      },
      {
        title: "VIII Semester Industry Internship (DLC-9) NOC Guidelines",
        message:
          "Students applying for 4–6 month VIII semester internships must submit the Internship Request Form with an authentic offer letter to their HoD / Departmental Internship Coordinator with tnp@mitsgwalior.in in CC to receive the official T&P Cell NOC.",
      },
    ],
  });

  console.log("MITS Gwalior seed completed successfully!");
  console.log(`Demo password for all seeded accounts: ${DEMO_PASSWORD}`);
  console.log("TPO (Ms. Hemlata Arya): tnp@mitsgwalior.in");
  console.log("Approved Recruiters: hr@tejasnetworks.example.com, campus@accenture.example.com");
  console.log("Pending Recruiter: talent@cgpower.example.com");
  console.log(`Eligible Student (IT): ${studentEligible.email} (0901IT231001)`);
  console.log("Ineligible Student (IT): 23it1042@mitsgwl.ac.in (0901IT231042)");
  console.log("Pending Student (CSE): 23cs1019@mitsgwl.ac.in (0901CS231019)");
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
