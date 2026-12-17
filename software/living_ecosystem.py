# Living Ecosystem - progressive frequency cycle
# f0=50/21 Hz, T=420ms, half=210ms, alpha=atan(4/3), 48 perspectives
# star = interactional surplus Sigma=F(a star b)-F(a)-F(b), NOT multiplication
import hashlib, math
F0=50/21; ALPHA=math.atan2(4,3)
class LivingEcosystem:
    def __init__(self):
        self.n=1; self.k=0; self.E=0; self.sigma=1
        self.interior=1475; self.residual=7451; self.debt=423
        self.genome=0; self.ledger="0"*64; self.admits=0; self.refuses=0
    @property
    def claimed(self): return self.interior+self.residual
    @property
    def freq(self): return F0*self.n
    @property
    def half_ms(self): return 210/self.n
    def tick(self, ht=31, claimed=None, interior=None, surplus=0):
        claimed=self.claimed if claimed is None else claimed
        interior=self.interior if interior is None else interior
        residual=claimed-interior
        admit=(residual==self.residual and surplus is not None)
        if admit:
            self.E+=abs(ht-31)+1; self.sigma=-self.sigma; self.admits+=1
            if self.n==48: self.k+=1
            self.n=self.n%48+1; self.genome=(self.genome+48)%42000
        else:
            self.refuses+=1
        self.ledger=hashlib.sha256(f"{self.ledger}|{ht}|{residual}|{surplus}|{admit}".encode()).hexdigest()
        return {"admit":admit,"n":self.n,"k":self.k,"E":self.E,"freq":self.freq,
                "half_ms":self.half_ms,"claimed":self.claimed,"residual":residual,
                "surplus":surplus,"genome":self.genome,"ledger":self.ledger}
if __name__=="__main__":
    eco=LivingEcosystem()
    for i in range(96):
        # every 12th tick claims one unit past the measured residual: it must be refused
        drift=1 if i%12==11 else 0
        print(eco.tick(ht=31+(i%7), claimed=eco.claimed+drift, surplus=i%5))
    print({"admits":eco.admits,"refuses":eco.refuses,"n":eco.n,"k":eco.k,"E":eco.E,"ledger":eco.ledger})
    # gate: both sides must be exercised, or the run fails
    if eco.admits==0 or eco.refuses==0: raise SystemExit("REFUSE gate untested")
