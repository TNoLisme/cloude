package com.simulatedbank.banking.fraud.domain;
import static org.junit.jupiter.api.Assertions.assertEquals;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.*;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** Business boundary matrix from DESIGN-ADV-07, using explicit synthetic facts. */
class AdvisoryV4AcceptanceMatrixTest {
 static BigDecimal n(String v){return new BigDecimal(v);}
 static final AdvisoryScenarioPolicy POLICY = new AdvisoryScenarioPolicy(new AdvisoryScenarioPolicy.Config(
 5,n("3"),n("1000000"),n("3"),n("500000"),Duration.ofHours(2),3,n("3000000"),Duration.ofMinutes(30),3,3,n("3"),n("2")));
 static class Data {
  BigDecimal amount=n("1200000"), median=n("400000"), last=n("100000"), pairMedian=n("400000"), sum=n("2000000");
  Integer source=5, recipient=1; Boolean same=false;
  boolean pair=false, complete=true, incoming=false, incomingComplete=true;
  int recent=1, baseline=0, days=0, prior=0, matches=1;
  Boolean distinct=true, senderSame=false, destSame=false;
  Duration age=Duration.ofMinutes(10), gap=Duration.ofDays(1);
  AdvisoryScenarioPolicy.Facts facts(){return new AdvisoryScenarioPolicy.Facts(amount,median,source,recipient,same,
   pair?new AdvisoryScenarioPolicy.Pair(complete,recent,n("100000"),age,last,baseline,days,pairMedian,gap,prior,sum):null,
   incoming?new AdvisoryScenarioPolicy.Incoming(incomingComplete,matches,distinct,senderSame,destSame):null);}
 }
 record Case(String id, String expected, Data data){}
 static void add(List<Case> out,String id,String expected,String base,Consumer<Data> change){
  var d=new Data();
  switch(base){
   case "C1" -> d.recipient=0;
   case "C2" -> d.pair=true;
   case "C3" -> {d.pair=true;d.baseline=3;d.days=3;d.prior=2;d.amount=n("1000000");}
   case "C4" -> {d.pair=true;d.baseline=3;d.days=3;d.age=Duration.ofHours(1);}
   case "C5" -> d.incoming=true;
  }
  change.accept(d);out.add(new Case(id,expected,d));
 }
 @TestFactory Stream<DynamicTest> boundaries(){
  var cases=new ArrayList<Case>();
  for(String c:List.of("C1","C2","C3","C4","C5"))add(cases,c+"-positive",c,c,d->{});
  for(int count:List.of(4,5,6))add(cases,"C1-source-"+count,count<5?"NONE":"C1","C1",d->d.source=count);
  add(cases,"C1-ratio-below","NONE","C1",d->d.amount=n("1199999.99"));
  add(cases,"C1-ratio-above","C1","C1",d->d.amount=n("1200000.01"));
  add(cases,"C1-known-recipient","NONE","C1",d->d.recipient=1);
  add(cases,"C1-unknown-owner","NONE","C1",d->d.same=null);
  add(cases,"C1-missing-median","NONE","C1",d->d.median=null);
  for(String c:List.of("C1","C2","C5"))add(cases,c+"-same-owner","NONE",c,d->{if(c.equals("C5"))d.senderSame=true;else d.same=true;});
  for(String c:List.of("C1","C2","C3","C4","C5"))add(cases,c+"-below-floor","NONE",c,d->d.amount=n("999999.99"));
  add(cases,"C2-window-equal","C2","C2",d->d.age=Duration.ofHours(2));
  add(cases,"C2-window-above","NONE","C2",d->d.age=Duration.ofHours(2).plusMillis(1));
  add(cases,"C2-age-zero","NONE","C2",d->d.age=Duration.ZERO);
  for(int count:List.of(0,2))add(cases,"C2-recent-"+count,"NONE","C2",d->d.recent=count);
  add(cases,"C2-has-baseline","NONE","C2",d->d.baseline=1);
  add(cases,"C2-truncated","NONE","C2",d->d.complete=false);
  add(cases,"C2-ratio-equal","C2","C2",d->{d.last=n("400000");d.amount=n("1200000");});
  add(cases,"C2-ratio-below","NONE","C2",d->{d.last=n("400000");d.amount=n("1199999.99");});
  add(cases,"C2-jump-above","C2","C2",d->{d.last=n("250000");d.amount=n("1000000");});
  add(cases,"C3-window-equal","C3","C3",d->d.age=Duration.ofMinutes(30));
  add(cases,"C3-window-above","NONE","C3",d->d.age=Duration.ofMinutes(30).plusMillis(1));
  add(cases,"C3-count-below","NONE","C3",d->d.prior=1);
  add(cases,"C3-sum-below","NONE","C3",d->d.sum=n("1999999.99"));
  for(String c:List.of("C3","C4")){
   add(cases,c+"-baseline-count-low","NONE",c,d->d.baseline=2);
   add(cases,c+"-baseline-days-low","NONE",c,d->d.days=2);
   add(cases,c+"-truncated","NONE",c,d->d.complete=false);
   add(cases,c+"-no-gap","NONE",c,d->d.gap=null);
   add(cases,c+"-zero-median","NONE",c,d->d.pairMedian=BigDecimal.ZERO);
   add(cases,c+"-same-owner-allowed",c,c,d->d.same=true);
  }
  add(cases,"C4-rhythm-equal","C4","C4",d->d.age=Duration.ofHours(12));
  add(cases,"C4-rhythm-above","NONE","C4",d->d.age=Duration.ofHours(12).plusMillis(1));
  add(cases,"C4-ratio-below","NONE","C4",d->d.amount=n("1199999.99"));
  add(cases,"C3-over-C4","C3","C3",d->d.amount=n("1200000"));
  add(cases,"C5-over-C2","C5","C2",d->d.incoming=true);
  add(cases,"C5-over-C3","C5","C3",d->d.incoming=true);
  for(int count:List.of(0,2))add(cases,"C5-match-"+count,"NONE","C5",d->d.matches=count);
  add(cases,"C5-incomplete","NONE","C5",d->d.incomingComplete=false);
  add(cases,"C5-unknown-counterparty","NONE","C5",d->d.distinct=null);
  add(cases,"C5-same-counterparty","NONE","C5",d->d.distinct=false);
  add(cases,"C5-destination-same-owner","NONE","C5",d->d.destSame=true);
  return cases.stream().map(c->DynamicTest.dynamicTest(c.id(),()->assertEquals(c.expected(),POLICY.evaluate(c.data().facts()).map(x->x.scenario().name()).orElse("NONE"))));
 }
}
